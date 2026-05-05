import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as amqp from 'amqplib';
import { Channel, ChannelModel, ConsumeMessage } from 'amqplib';
import { getNumberEnv } from '../common/config/number-env';
import { RabbitMQPublisher } from '../common/rabbitmq/rabbitmq.publisher';
import { buildRetryHeaders, getJsonPayload, getRetryCount, safeJsonPayload } from '../common/rabbitmq/rabbitmq.retry';
import { RabbitTopology, setupRabbitTopology } from '../common/rabbitmq/rabbitmq.topology';
import { TelegramNotificationEvent } from '../common/types/events';
import { TelegramClientService } from './telegram-client.service';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

@Injectable()
export class TelegramEventsConsumerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TelegramEventsConsumerService.name);
  private readonly processedEventIds = new Set<string>();
  private connection?: ChannelModel;
  private channel?: Channel;

  constructor(
    private readonly config: ConfigService,
    private readonly publisher: RabbitMQPublisher,
    private readonly telegramClient: TelegramClientService
  ) {}

  async onModuleInit(): Promise<void> {
    await this.startConsumer();
  }

  async onModuleDestroy(): Promise<void> {
    await this.channel?.close().catch(() => undefined);
    await this.connection?.close().catch(() => undefined);
  }

  private async startConsumer(): Promise<void> {
    const url = this.config.get<string>('RABBITMQ_URL', 'amqp://guest:guest@localhost:5672');
    const retryDelayMs = getNumberEnv(this.config, 'RABBITMQ_RETRY_DELAY_MS', 5000);

    for (let attempt = 1; attempt <= 20; attempt += 1) {
      try {
        this.connection = await amqp.connect(url);
        this.channel = await this.connection.createChannel();
        await setupRabbitTopology(this.channel, retryDelayMs);
        await this.channel.prefetch(1);

        this.connection.on('error', (error) => this.logger.error(`RabbitMQ connection error: ${error.message}`));
        this.connection.on('close', () => this.logger.warn('RabbitMQ connection closed'));

        await this.channel.consume(
          RabbitTopology.queues.telegram,
          (message) => {
            if (message) {
              void this.handleMessage(message);
            }
          },
          { noAck: false }
        );

        this.logger.log(`Listening queue=${RabbitTopology.queues.telegram}`);
        return;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.warn(`Telegram consumer connect attempt ${attempt}/20 failed: ${message}`);
        await sleep(1000 * attempt);
      }
    }

    throw new Error('Telegram consumer could not connect after 20 attempts');
  }

  private async handleMessage(message: ConsumeMessage): Promise<void> {
    try {
      const event = getJsonPayload<TelegramNotificationEvent>(message);
      this.validateEvent(event);

      if (this.processedEventIds.has(event.eventId)) {
        this.logger.warn(`Duplicate Telegram event skipped. eventId=${event.eventId}`);
        this.channel!.ack(message);
        return;
      }

      await this.telegramClient.sendMessage({
        text: event.data.text,
        chatId: event.data.chatId
      });

      this.processedEventIds.add(event.eventId);
      this.channel!.ack(message);
      this.logger.log(`Telegram event processed. eventId=${event.eventId}`);
    } catch (error) {
      await this.retryOrDeadLetter(message, error);
    }
  }

  private validateEvent(event: TelegramNotificationEvent): void {
    if (!event.eventId || typeof event.eventId !== 'string') {
      throw new Error('eventId is required');
    }

    if (!event.data?.text || typeof event.data.text !== 'string') {
      throw new Error('data.text is required');
    }
  }

  private async retryOrDeadLetter(message: ConsumeMessage, error: unknown): Promise<void> {
    const maxRetries = getNumberEnv(this.config, 'RABBITMQ_MAX_RETRIES', 3);
    const retryCount = getRetryCount(message);
    const payload = safeJsonPayload(message);
    const messageId = message.properties.messageId;
    const errorText = error instanceof Error ? error.message : String(error);

    if (retryCount < maxRetries) {
      await this.publisher.publish(
        RabbitTopology.exchanges.telegramRetry,
        RabbitTopology.routingKeys.telegramRetry,
        payload,
        {
          messageId,
          headers: buildRetryHeaders(message, retryCount, error)
        }
      );

      this.channel!.ack(message);
      this.logger.warn(`Telegram sending failed. Sent to retry. retry=${retryCount + 1}/${maxRetries}, error=${errorText}`);
      return;
    }

    await this.publisher.publish(
      RabbitTopology.exchanges.telegramDlx,
      RabbitTopology.routingKeys.telegramDlq,
      payload,
      {
        messageId,
        headers: {
          ...message.properties.headers,
          'x-final-error': errorText,
          'x-dead-lettered-at': new Date().toISOString()
        }
      }
    );

    this.channel!.ack(message);
    this.logger.error(`Telegram event moved to DLQ after ${maxRetries} retries. error=${errorText}`);
  }
}
