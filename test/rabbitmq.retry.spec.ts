import { getRetryCount } from '../src/common/rabbitmq/rabbitmq.retry';

describe('getRetryCount', () => {
  it('returns retry count from numeric header', () => {
    expect(getRetryCount({ properties: { headers: { 'x-retry-count': 2 } } } as any)).toBe(2);
  });

  it('returns 0 when header is missing', () => {
    expect(getRetryCount({ properties: { headers: {} } } as any)).toBe(0);
  });
});
