import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as amqp from 'amqplib';
import { Channel, ChannelModel, ConsumeMessage } from 'amqplib';
import { getNumberEnv } from '../common/config/number-env';
import { RabbitMQPublisher } from '../common/rabbitmq/rabbitmq.publisher';
import { buildRetryHeaders, getJsonPayload, getRetryCount, safeJsonPayload } from '../common/rabbitmq/rabbitmq.retry';
import { RabbitTopology, setupRabbitTopology } from '../common/rabbitmq/rabbitmq.topology';
import { NotificationCreatedEvent, TelegramNotificationEvent } from '../common/types/events';
import { formatTelegramText } from './notification.formatter';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

@Injectable()
export class EventsConsumerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(EventsConsumerService.name);
  private readonly processedEventIds = new Set<string>();
  private connection?: ChannelModel;
  private channel?: Channel;

  constructor(
    private readonly config: ConfigService,
    private readonly publisher: RabbitMQPublisher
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
          RabbitTopology.queues.events,
          (message) => {
            if (message) {
              void this.handleMessage(message);
            }
          },
          { noAck: false }
        );

        this.logger.log(`Listening queue=${RabbitTopology.queues.events}`);
        return;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.warn(`Consumer connect attempt ${attempt}/20 failed: ${message}`);
        await sleep(1000 * attempt);
      }
    }

    throw new Error('Events consumer could not connect after 20 attempts');
  }

  private async handleMessage(message: ConsumeMessage): Promise<void> {
    try {
      const event = getJsonPayload<NotificationCreatedEvent>(message);
      this.validateEvent(event);

      if (this.processedEventIds.has(event.eventId)) {
        this.logger.warn(`Duplicate event skipped. eventId=${event.eventId}`);
        this.channel!.ack(message);
        return;
      }

      const telegramEvent: TelegramNotificationEvent = {
        eventId: event.eventId,
        sourceEventId: event.eventId,
        type: 'telegram.notification.requested',
        occurredAt: new Date().toISOString(),
        data: {
          text: formatTelegramText(event),
          chatId: event.data.chatId,
          metadata: event.data.metadata
        }
      };

      await this.publisher.publish(
        RabbitTopology.exchanges.telegram,
        RabbitTopology.routingKeys.telegramNotify,
        telegramEvent,
        {
          messageId: telegramEvent.eventId,
          headers: {
            eventId: telegramEvent.eventId,
            sourceEventId: telegramEvent.sourceEventId,
            eventType: telegramEvent.type,
            consumer: 'consumer-service'
          }
        }
      );

      this.processedEventIds.add(event.eventId);
      this.channel!.ack(message);
      this.logger.log(`Event processed and forwarded to Telegram queue. eventId=${event.eventId}`);
    } catch (error) {
      await this.retryOrDeadLetter(message, error);
    }
  }

  private validateEvent(event: NotificationCreatedEvent): void {
    if (!event.eventId || typeof event.eventId !== 'string') {
      throw new Error('eventId is required');
    }

    if (!event.data?.message || typeof event.data.message !== 'string') {
      throw new Error('data.message is required');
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
        RabbitTopology.exchanges.eventsRetry,
        RabbitTopology.routingKeys.notificationRetry,
        payload,
        {
          messageId,
          headers: buildRetryHeaders(message, retryCount, error)
        }
      );

      this.channel!.ack(message);
      this.logger.warn(`Event processing failed. Sent to retry. retry=${retryCount + 1}/${maxRetries}, error=${errorText}`);
      return;
    }

    await this.publisher.publish(
      RabbitTopology.exchanges.eventsDlx,
      RabbitTopology.routingKeys.notificationDlq,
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
    this.logger.error(`Event moved to DLQ after ${maxRetries} retries. error=${errorText}`);
  }
}
