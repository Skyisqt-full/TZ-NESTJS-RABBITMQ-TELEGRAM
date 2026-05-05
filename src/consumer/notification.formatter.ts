import { NotificationCreatedEvent } from '../common/types/events';

export function formatTelegramText(event: NotificationCreatedEvent): string {
  const metadata = event.data.metadata && Object.keys(event.data.metadata).length > 0
    ? `\n\nMetadata: ${JSON.stringify(event.data.metadata)}`
    : '';

  return [
    '<b>Новое событие</b>',
    `ID: <code>${event.eventId}</code>`,
    `Тип: <code>${event.type}</code>`,
    `Время: ${event.occurredAt}`,
    '',
    event.data.message,
    metadata
  ].join('\n');
}
