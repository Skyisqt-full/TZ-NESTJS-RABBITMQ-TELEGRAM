export interface NotificationCreatedEvent {
  eventId: string;
  type: string;
  occurredAt: string;
  data: {
    message: string;
    chatId?: string;
    metadata?: Record<string, unknown>;
  };
}

export interface TelegramNotificationEvent {
  eventId: string;
  sourceEventId: string;
  type: 'telegram.notification.requested';
  occurredAt: string;
  data: {
    text: string;
    chatId?: string;
    metadata?: Record<string, unknown>;
  };
}

export interface PublishOptions {
  messageId?: string;
  headers?: Record<string, unknown>;
}
