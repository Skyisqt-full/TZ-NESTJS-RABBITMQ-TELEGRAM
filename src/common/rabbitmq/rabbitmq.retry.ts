import { ConsumeMessage } from 'amqplib';

export function getRetryCount(message: ConsumeMessage): number {
  const value = message.properties.headers?.['x-retry-count'];

  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }

  if (typeof value === 'string') {
    const parsed = Number.parseInt(value, 10);
    return Number.isNaN(parsed) ? 0 : parsed;
  }

  return 0;
}

export function getJsonPayload<T>(message: ConsumeMessage): T {
  return JSON.parse(message.content.toString('utf8')) as T;
}

export function safeJsonPayload(message: ConsumeMessage): unknown {
  try {
    return JSON.parse(message.content.toString('utf8')) as unknown;
  } catch {
    return {
      rawPayload: message.content.toString('utf8')
    };
  }
}

export function buildRetryHeaders(
  message: ConsumeMessage,
  retryCount: number,
  error: unknown
): Record<string, unknown> {
  return {
    ...message.properties.headers,
    'x-retry-count': retryCount + 1,
    'x-last-error': error instanceof Error ? error.message : String(error),
    'x-last-error-at': new Date().toISOString()
  };
}
