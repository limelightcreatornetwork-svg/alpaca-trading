import alpaca from './alpaca-client';
import { alpacaConfig } from './env';
import { alpacaTradingCircuit, alpacaMarketDataCircuit } from './circuit-breaker';
import { createLogger } from './logger';

const log = createLogger('crypto');

export interface CryptoOrderRequest {
  symbol: string; // e.g. BTC/USD, ETH/USD
  qty?: number;
  notional?: number; // dollar amount instead of qty
  side: 'buy' | 'sell';
  type: 'market' | 'limit';
  time_in_force: 'day' | 'gtc' | 'ioc' | 'fok';
  limit_price?: number;
}

export interface CryptoQuote {
  bid: number;
  ask: number;
  last: number;
}

export interface CryptoBar {
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  vwap: number;
}

// --- Validation ---

const CRYPTO_SYMBOL_REGEX = /^[A-Z]{2,10}\/USD$/;

export function normalizeCryptoSymbol(symbol: string): string {
  // Accept both BTC/USD and BTCUSD formats
  const upper = symbol.toUpperCase().trim();
  if (upper.includes('/')) return upper;
  if (upper.endsWith('USD') && upper.length > 3) {
    return `${upper.slice(0, -3)}/USD`;
  }
  return upper;
}

export function validateCryptoOrder(order: CryptoOrderRequest): { valid: true } | { valid: false; error: string } {
  const symbol = normalizeCryptoSymbol(order.symbol);
  if (!CRYPTO_SYMBOL_REGEX.test(symbol)) {
    return { valid: false, error: 'Invalid crypto symbol. Must be in format BTC/USD.' };
  }
  if (!order.qty && !order.notional) {
    return { valid: false, error: 'Either qty or notional is required.' };
  }
  if (order.qty && order.notional) {
    return { valid: false, error: 'Specify either qty or notional, not both.' };
  }
  if (order.qty && (order.qty <= 0 || !Number.isFinite(order.qty))) {
    return { valid: false, error: 'Quantity must be a positive number.' };
  }
  if (order.notional && (order.notional <= 0 || !Number.isFinite(order.notional))) {
    return { valid: false, error: 'Notional must be a positive number.' };
  }
  if (!['buy', 'sell'].includes(order.side)) {
    return { valid: false, error: 'Side must be buy or sell.' };
  }
  if (!['market', 'limit'].includes(order.type)) {
    return { valid: false, error: 'Crypto orders must be market or limit.' };
  }
  if (!['day', 'gtc', 'ioc', 'fok'].includes(order.time_in_force)) {
    return { valid: false, error: 'Invalid time_in_force for crypto.' };
  }
  if (order.type === 'limit' && (!order.limit_price || order.limit_price <= 0)) {
    return { valid: false, error: 'limit_price is required for limit orders.' };
  }
  return { valid: true };
}

// --- Trading ---

export async function submitCryptoOrder(order: CryptoOrderRequest): Promise<Record<string, unknown>> {
  const normalized = { ...order, symbol: normalizeCryptoSymbol(order.symbol) };
  const validation = validateCryptoOrder(normalized);
  if (!validation.valid) throw new Error(validation.error);

  return alpacaTradingCircuit.execute(async () => {
    log.info('Submitting crypto order', { symbol: normalized.symbol, side: order.side, qty: order.qty, notional: order.notional });

    // Use the SDK's createOrder - it handles crypto symbols like BTC/USD
    const orderPayload: Record<string, unknown> = {
      symbol: normalized.symbol,
      side: order.side,
      type: order.type,
      time_in_force: order.time_in_force,
    };

    if (order.qty) orderPayload.qty = order.qty;
    if (order.notional) orderPayload.notional = order.notional;
    if (order.limit_price) orderPayload.limit_price = order.limit_price;

    const result = await alpaca.createOrder(orderPayload);
    return result as unknown as Record<string, unknown>;
  });
}

// --- Market Data (REST — SDK lacks crypto data methods) ---

function toNumber(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'string') {
    const parsed = parseFloat(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export async function getCryptoQuote(symbol: string): Promise<CryptoQuote> {
  return alpacaMarketDataCircuit.execute(async () => {
    const normalized = normalizeCryptoSymbol(symbol);
    // Crypto data uses data.alpaca.markets/v1beta3/crypto/us/latest/quotes
    const encodedSymbol = encodeURIComponent(normalized);
    const url = `${alpacaConfig.dataUrl}/v1beta3/crypto/us/latest/quotes?symbols=${encodedSymbol}`;

    const response = await fetch(url, {
      headers: {
        'APCA-API-KEY-ID': alpacaConfig.apiKey,
        'APCA-API-SECRET-KEY': alpacaConfig.apiSecret,
      },
    });

    if (!response.ok) {
      throw new Error(`Crypto quote API error (${response.status})`);
    }

    const data = await response.json() as Record<string, unknown>;
    const quotes = data.quotes as Record<string, Record<string, unknown>> | undefined;
    const quote = quotes?.[normalized] || {};

    return {
      bid: toNumber(quote.bp),
      ask: toNumber(quote.ap),
      last: toNumber(quote.bp), // crypto doesn't have "last" in quotes, use bid
    };
  });
}

export async function getCryptoBars(symbol: string, params: {
  timeframe?: string;
  limit?: number;
} = {}): Promise<CryptoBar[]> {
  return alpacaMarketDataCircuit.execute(async () => {
    const normalized = normalizeCryptoSymbol(symbol);
    const timeframe = params.timeframe ?? '5Min';
    const limit = params.limit ?? 100;
    const encodedSymbol = encodeURIComponent(normalized);

    const url = `${alpacaConfig.dataUrl}/v1beta3/crypto/us/bars?symbols=${encodedSymbol}&timeframe=${timeframe}&limit=${limit}`;

    const response = await fetch(url, {
      headers: {
        'APCA-API-KEY-ID': alpacaConfig.apiKey,
        'APCA-API-SECRET-KEY': alpacaConfig.apiSecret,
      },
    });

    if (!response.ok) {
      throw new Error(`Crypto bars API error (${response.status})`);
    }

    const data = await response.json() as Record<string, unknown>;
    const barData = data.bars as Record<string, Record<string, unknown>[]> | undefined;
    const bars = barData?.[normalized] || [];

    return bars.map(bar => ({
      timestamp: String(bar.t ?? ''),
      open: toNumber(bar.o),
      high: toNumber(bar.h),
      low: toNumber(bar.l),
      close: toNumber(bar.c),
      volume: toNumber(bar.v),
      vwap: toNumber(bar.vw),
    }));
  });
}
