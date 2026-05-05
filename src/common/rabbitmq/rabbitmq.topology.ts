import type { Channel, ConfirmChannel } from 'amqplib';

export const RabbitTopology = {
  exchanges: {
    events: 'events.exchange',
    eventsRetry: 'events.retry.exchange',
    eventsDlx: 'events.dlx.exchange',
    telegram: 'telegram.exchange',
    telegramRetry: 'telegram.retry.exchange',
    telegramDlx: 'telegram.dlx.exchange'
  },
  queues: {
    events: 'events.notification.queue',
    eventsRetry: 'events.notification.retry.queue',
    eventsDlq: 'events.notification.dlq',
    telegram: 'telegram.notification.queue',
    telegramRetry: 'telegram.notification.retry.queue',
    telegramDlq: 'telegram.notification.dlq'
  },
  routingKeys: {
    notificationCreated: 'notification.created',
    notificationRetry: 'notification.retry',
    notificationDlq: 'notification.dlq',
    telegramNotify: 'telegram.notify',
    telegramRetry: 'telegram.retry',
    telegramDlq: 'telegram.dlq'
  }
} as const;

export async function setupRabbitTopology(
  channel: Channel | ConfirmChannel,
  retryDelayMs: number
): Promise<void> {
  await channel.assertExchange(RabbitTopology.exchanges.events, 'direct', { durable: true });
  await channel.assertExchange(RabbitTopology.exchanges.eventsRetry, 'direct', { durable: true });
  await channel.assertExchange(RabbitTopology.exchanges.eventsDlx, 'direct', { durable: true });

  await channel.assertQueue(RabbitTopology.queues.events, { durable: true });
  await channel.bindQueue(
    RabbitTopology.queues.events,
    RabbitTopology.exchanges.events,
    RabbitTopology.routingKeys.notificationCreated
  );

  await channel.assertQueue(RabbitTopology.queues.eventsRetry, {
    durable: true,
    arguments: {
      'x-message-ttl': retryDelayMs,
      'x-dead-letter-exchange': RabbitTopology.exchanges.events,
      'x-dead-letter-routing-key': RabbitTopology.routingKeys.notificationCreated
    }
  });
  await channel.bindQueue(
    RabbitTopology.queues.eventsRetry,
    RabbitTopology.exchanges.eventsRetry,
    RabbitTopology.routingKeys.notificationRetry
  );

  await channel.assertQueue(RabbitTopology.queues.eventsDlq, { durable: true });
  await channel.bindQueue(
    RabbitTopology.queues.eventsDlq,
    RabbitTopology.exchanges.eventsDlx,
    RabbitTopology.routingKeys.notificationDlq
  );

  await channel.assertExchange(RabbitTopology.exchanges.telegram, 'direct', { durable: true });
  await channel.assertExchange(RabbitTopology.exchanges.telegramRetry, 'direct', { durable: true });
  await channel.assertExchange(RabbitTopology.exchanges.telegramDlx, 'direct', { durable: true });

  await channel.assertQueue(RabbitTopology.queues.telegram, { durable: true });
  await channel.bindQueue(
    RabbitTopology.queues.telegram,
    RabbitTopology.exchanges.telegram,
    RabbitTopology.routingKeys.telegramNotify
  );

  await channel.assertQueue(RabbitTopology.queues.telegramRetry, {
    durable: true,
    arguments: {
      'x-message-ttl': retryDelayMs,
      'x-dead-letter-exchange': RabbitTopology.exchanges.telegram,
      'x-dead-letter-routing-key': RabbitTopology.routingKeys.telegramNotify
    }
  });
  await channel.bindQueue(
    RabbitTopology.queues.telegramRetry,
    RabbitTopology.exchanges.telegramRetry,
    RabbitTopology.routingKeys.telegramRetry
  );

  await channel.assertQueue(RabbitTopology.queues.telegramDlq, { durable: true });
  await channel.bindQueue(
    RabbitTopology.queues.telegramDlq,
    RabbitTopology.exchanges.telegramDlx,
    RabbitTopology.routingKeys.telegramDlq
  );
}
