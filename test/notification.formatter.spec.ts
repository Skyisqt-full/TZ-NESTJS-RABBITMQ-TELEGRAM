import { formatTelegramText } from '../src/consumer/notification.formatter';
import { NotificationCreatedEvent } from '../src/common/types/events';

describe('formatTelegramText', () => {
  it('builds readable Telegram text with event id and message', () => {
    const event: NotificationCreatedEvent = {
      eventId: '11111111-1111-4111-8111-111111111111',
      type: 'notification.created',
      occurredAt: '2026-05-03T10:00:00.000Z',
      data: {
        message: 'Проверка уведомления',
        metadata: { source: 'test' }
      }
    };

    const result = formatTelegramText(event);

    expect(result).toContain(event.eventId);
    expect(result).toContain('Проверка уведомления');
    expect(result).toContain('Metadata');
  });
});
