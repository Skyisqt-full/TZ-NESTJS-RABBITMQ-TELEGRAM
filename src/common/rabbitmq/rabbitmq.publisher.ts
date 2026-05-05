import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as amqp from 'amqplib';
import { ChannelModel, ConfirmChannel, Options } from 'amqplib';
import { PublishOptions } from '../types/events';
import { getNumberEnv } from '../config/number-env';
import { setupRabbitTopology } from './rabbitmq.topology';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

@Injectable()
export class RabbitMQPublisher implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(RabbitMQPublisher.name);
  private connection?: ChannelModel;
  private channel?: ConfirmChannel;
  private connecting?: Promise<void>;

  constructor(private readonly config: ConfigService) {}

  async onModuleInit(): Promise<void> {
    await this.ensureConnected();
  }

  async onModuleDestroy(): Promise<void> {
    await this.channel?.close().catch(() => undefined);
    await this.connection?.close().catch(() => undefined);
  }

  async publish<T>(
    exchange: string,
    routingKey: string,
    payload: T,
    options: PublishOptions = {}
  ): Promise<void> {
    const maxAttempts = getNumberEnv(this.config, 'RABBITMQ_PUBLISH_RETRIES', 5);
    const body = Buffer.from(JSON.stringify(payload));

    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        await this.ensureConnected();

        const publishOptions: Options.Publish = {
          persistent: true,
          contentType: 'application/json',
          timestamp: Date.now(),
          messageId: options.messageId,
          headers: options.headers
        };

        const acceptedByWriteBuffer = this.channel!.publish(exchange, routingKey, body, publishOptions);

        if (!acceptedByWriteBuffer) {
          this.logger.warn(`RabbitMQ write buffer is full. Waiting for confirm. exchange=${exchange}`);
        }

        await this.channel!.waitForConfirms();
        this.logger.log(`Message published. exchange=${exchange}, routingKey=${routingKey}, messageId=${options.messageId ?? 'n/a'}`);
        return;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.warn(`Publish attempt ${attempt}/${maxAttempts} failed: ${message}`);
        this.channel = undefined;
        this.connection = undefined;

        if (attempt === maxAttempts) {
          throw error;
        }

        await sleep(500 * attempt);
      }
    }
  }

  private async ensureConnected(): Promise<void> {
    if (this.channel && this.connection) {
      return;
    }

    if (!this.connecting) {
      this.connecting = this.connect();
    }

    try {
      await this.connecting;
    } finally {
      this.connecting = undefined;
    }
  }

  private async connect(): Promise<void> {
    const url = this.config.get<string>('RABBITMQ_URL', 'amqp://guest:guest@localhost:5672');
    const retryDelayMs = getNumberEnv(this.config, 'RABBITMQ_RETRY_DELAY_MS', 5000);

    for (let attempt = 1; attempt <= 20; attempt += 1) {
      try {
        this.connection = await amqp.connect(url);
        this.channel = await this.connection.createConfirmChannel();
        await setupRabbitTopology(this.channel, retryDelayMs);

        this.connection.on('close', () => {
          this.logger.warn('RabbitMQ connection closed');
          this.connection = undefined;
          this.channel = undefined;
        });

        this.connection.on('error', (error) => {
          this.logger.error(`RabbitMQ connection error: ${error.message}`);
        });

        this.logger.log('RabbitMQ publisher connected');
        return;
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        this.logger.warn(`RabbitMQ connect attempt ${attempt}/20 failed: ${message}`);
        await sleep(1000 * attempt);
      }
    }

    throw new Error('RabbitMQ publisher could not connect after 20 attempts');
  }
}
