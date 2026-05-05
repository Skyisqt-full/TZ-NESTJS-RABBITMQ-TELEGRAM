import { Injectable } from '@nestjs/common';
import { randomUUID } from 'crypto';
import { RabbitMQPublisher } from '../common/rabbitmq/rabbitmq.publisher';
import { RabbitTopology } from '../common/rabbitmq/rabbitmq.topology';
import { NotificationCreatedEvent } from '../common/types/events';
import { PublishNotificationDto } from './dto/publish-notification.dto';

@Injectable()
export class ProducerService {
  constructor(private readonly publisher: RabbitMQPublisher) {}

  async publishNotification(dto: PublishNotificationDto): Promise<{ status: 'published'; eventId: string }> {
    const event: NotificationCreatedEvent = {
      eventId: dto.eventId ?? randomUUID(),
      type: dto.type ?? 'notification.created',
      occurredAt: new Date().toISOString(),
      data: {
        message: dto.message,
        chatId: dto.chatId,
        metadata: dto.metadata ?? {}
      }
    };

    await this.publisher.publish(
      RabbitTopology.exchanges.events,
      RabbitTopology.routingKeys.notificationCreated,
      event,
      {
        messageId: event.eventId,
        headers: {
          eventId: event.eventId,
          eventType: event.type,
          producer: 'producer-service'
        }
      }
    );

    return {
      status: 'published',
      eventId: event.eventId
    };
  }
}
