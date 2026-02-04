import { alpacaConfig } from './env';
import { alpacaTradingCircuit, alpacaMarketDataCircuit } from './circuit-breaker';
import { createLogger } from './logger';

const log = createLogger('options');

export interface OptionsOrderRequest {
  symbol: string; // OCC symbol e.g. AAPL240119C00150000
  qty: number;
  side: 'buy' | 'sell';
  type: 'market' | 'limit';
  time_in_force: 'day' | 'gtc';
  limit_price?: number;
}

export interface OptionsContract {
  id: string;
  symbol: string;
  name: string;
  status: string;
  tradable: boolean;
  expiration_date: string;
  strike_price: string;
  type: string; // call or put
  underlying_symbol: string;
}

export interface OptionsSnapshot {
  latestQuote?: { bid: number; ask: number; bidSize: number; askSize: number };
  latestTrade?: { price: number; size: number };
  greeks?: { delta: number; gamma: number; theta: number; vega: number; rho: number };
  impliedVolatility?: number;
}

// --- Validation ---

// OCC option symbol: AAPL240119C00150000
const OCC_REGEX = /^[A-Z]{1,6}\d{6}[CP]\d{8}$/;

export function parseOptionSymbol(symbol: string): {
  underlying: string;
  expiration: string;
  type: 'call' | 'put';
  strike: number;
} | null {
  if (!OCC_REGEX.test(symbol)) return null;

  // Find where the date starts (first digit sequence)
  const match = symbol.match(/^([A-Z]+)(\d{6})([CP])(\d{8})$/);
  if (!match) return null;

  const [, underlying, dateStr, cpFlag, strikeStr] = match;
  const year = 2000 + parseInt(dateStr.slice(0, 2));
  const month = dateStr.slice(2, 4);
  const day = dateStr.slice(4, 6);

  return {
    underlying,
    expiration: `${year}-${month}-${day}`,
    type: cpFlag === 'C' ? 'call' : 'put',
    strike: parseInt(strikeStr) / 1000,
  };
}

export function buildOptionSymbol(underlying: string, expiration: string, type: 'call' | 'put', strike: number): string {
  const date = expiration.replace(/-/g, '').slice(2); // YYMMDD
  const cp = type === 'call' ? 'C' : 'P';
  const strikeStr = Math.round(strike * 1000).toString().padStart(8, '0');
  return `${underlying.toUpperCase()}${date}${cp}${strikeStr}`;
}

export function validateOptionsOrder(order: OptionsOrderRequest): { valid: true } | { valid: false; error: string } {
  if (!order.symbol || !OCC_REGEX.test(order.symbol)) {
    return { valid: false, error: 'Invalid OCC option symbol format. Example: AAPL240119C00150000' };
  }
  if (!order.qty || order.qty <= 0 || !Number.isInteger(order.qty)) {
    return { valid: false, error: 'Quantity must be a positive integer (contracts).' };
  }
  if (!['buy', 'sell'].includes(order.side)) {
    return { valid: false, error: 'Side must be buy or sell.' };
  }
  if (!['market', 'limit'].includes(order.type)) {
    return { valid: false, error: 'Options orders must be market or limit.' };
  }
  if (!['day', 'gtc'].includes(order.time_in_force)) {
    return { valid: false, error: 'Time in force must be day or gtc for options.' };
  }
  if (order.type === 'limit' && (!order.limit_price || order.limit_price <= 0)) {
    return { valid: false, error: 'limit_price is required for limit orders.' };
  }
  return { valid: true };
}

// --- REST helpers ---

async function optionsFetch<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const baseUrl = alpacaConfig.isPaper ? 'https://paper-api.alpaca.markets' : 'https://api.alpaca.markets';
  const url = `${baseUrl}${path}`;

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
    throw new Error(`Alpaca options API error (${response.status}): ${error}`);
  }
  return response.json();
}

// --- Trading ---

export async function submitOptionsOrder(order: OptionsOrderRequest): Promise<Record<string, unknown>> {
  const validation = validateOptionsOrder(order);
  if (!validation.valid) throw new Error(validation.error);

  return alpacaTradingCircuit.execute(async () => {
    log.info('Submitting options order', { symbol: order.symbol, side: order.side, qty: order.qty });
    return optionsFetch('/v2/orders', {
      method: 'POST',
      body: {
        symbol: order.symbol,
        qty: order.qty.toString(),
        side: order.side,
        type: order.type,
        time_in_force: order.time_in_force,
        limit_price: order.limit_price?.toString(),
      },
    });
  });
}

export async function exerciseOption(contractId: string): Promise<Record<string, unknown>> {
  return alpacaTradingCircuit.execute(async () => {
    log.info('Exercising option', { contractId });
    return optionsFetch(`/v2/positions/${contractId}/exercise`, { method: 'POST' });
  });
}

// --- Market Data ---

export async function getOptionsChain(underlyingSymbol: string, params: {
  expiration_date?: string;
  type?: 'call' | 'put';
  strike_price_gte?: number;
  strike_price_lte?: number;
} = {}): Promise<OptionsContract[]> {
  return alpacaMarketDataCircuit.execute(async () => {
    const searchParams = new URLSearchParams({
      underlying_symbols: underlyingSymbol,
      status: 'active',
    });
    if (params.expiration_date) searchParams.set('expiration_date', params.expiration_date);
    if (params.type) searchParams.set('type', params.type);
    if (params.strike_price_gte) searchParams.set('strike_price_gte', params.strike_price_gte.toString());
    if (params.strike_price_lte) searchParams.set('strike_price_lte', params.strike_price_lte.toString());

    const result = await optionsFetch<{ option_contracts: OptionsContract[] }>(
      `/v2/options/contracts?${searchParams.toString()}`
    );
    return result.option_contracts || [];
  });
}

export async function getOptionsSnapshots(symbols: string[]): Promise<Record<string, OptionsSnapshot>> {
  return alpacaMarketDataCircuit.execute(async () => {
    const searchParams = new URLSearchParams();
    symbols.forEach(s => searchParams.append('symbols', s));
    return optionsFetch<Record<string, OptionsSnapshot>>(
      `/v1beta1/options/snapshots?${searchParams.toString()}`
    );
  });
}
