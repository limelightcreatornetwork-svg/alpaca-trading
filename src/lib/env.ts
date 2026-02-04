import { createLogger } from './logger';

export function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing required environment variable: ${name}. ` +
      `Please set it in your .env file or environment.`
    );
  }
  return value;
}

export function getOptionalEnv(name: string, defaultValue: string): string {
  return process.env[name] || defaultValue;
}

export function getBooleanEnv(name: string, defaultValue: boolean = false): boolean {
  const value = process.env[name];
  if (!value) return defaultValue;
  return value.toLowerCase() === 'true' || value === '1';
}

export function getNumericEnv(name: string, defaultValue: number): number {
  const value = process.env[name];
  if (!value) return defaultValue;
  const parsed = parseFloat(value);
  if (isNaN(parsed)) {
    createLogger('env').warn('Invalid numeric env var', { name, value, defaultValue });
    return defaultValue;
  }
  return parsed;
}

export const alpacaConfig = {
  get apiKey(): string { return getRequiredEnv('ALPACA_API_KEY'); },
  get apiSecret(): string { return getRequiredEnv('ALPACA_API_SECRET'); },
  get isPaper(): boolean { return getBooleanEnv('ALPACA_PAPER', true); },
  get baseUrl(): string {
    return getOptionalEnv(
      'ALPACA_BASE_URL',
      getBooleanEnv('ALPACA_PAPER', true)
        ? 'https://paper-api.alpaca.markets'
        : 'https://api.alpaca.markets'
    );
  },
  get dataUrl(): string {
    return getOptionalEnv('ALPACA_DATA_URL', 'https://data.alpaca.markets');
  },
} as const;
