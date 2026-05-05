import { ProducerService } from '../src/producer/producer.service';
import { RabbitMQPublisher } from '../src/common/rabbitmq/rabbitmq.publisher';
import { RabbitTopology } from '../src/common/rabbitmq/rabbitmq.topology';

describe('ProducerService', () => {
  it('publishes notification.created event with provided eventId', async () => {
    const publisher = {
      publish: jest.fn().mockResolvedValue(undefined)
    } as unknown as RabbitMQPublisher;

    const service = new ProducerService(publisher);
    const eventId = '11111111-1111-4111-8111-111111111111';

    const result = await service.publishNotification({
      eventId,
      message: 'Hello RabbitMQ',
      chatId: '123456'
    });

    expect(result).toEqual({ status: 'published', eventId });
    expect(publisher.publish).toHaveBeenCalledWith(
      RabbitTopology.exchanges.events,
      RabbitTopology.routingKeys.notificationCreated,
      expect.objectContaining({ eventId }),
      expect.objectContaining({ messageId: eventId })
    );
  });
});
