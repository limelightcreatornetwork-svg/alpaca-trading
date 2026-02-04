import Alpaca from '@alpacahq/alpaca-trade-api';
import { alpacaConfig } from './env';

const alpaca = new Alpaca({
  keyId: alpacaConfig.apiKey,
  secretKey: alpacaConfig.apiSecret,
  paper: alpacaConfig.isPaper,
  baseUrl: alpacaConfig.baseUrl,
});

export default alpaca;

export async function alpacaFetch<T>(url: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const response = await fetch(url, {
    method: options.method || 'GET',
    headers: {
      'APCA-API-KEY-ID': alpacaConfig.apiKey,
      'APCA-API-SECRET-KEY': alpacaConfig.apiSecret,
      'Content-Type': 'application/json',
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Alpaca API error (${response.status}): ${error}`);
  }
  return response.json();
}
