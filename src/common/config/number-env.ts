import { ConfigService } from '@nestjs/config';

export function getNumberEnv(config: ConfigService, key: string, defaultValue: number): number {
  const rawValue = config.get<string | number>(key);

  if (rawValue === undefined || rawValue === null || rawValue === '') {
    return defaultValue;
  }

  const parsed = Number(rawValue);
  return Number.isFinite(parsed) ? parsed : defaultValue;
}
