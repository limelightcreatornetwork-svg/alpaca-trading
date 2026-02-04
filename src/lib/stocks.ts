import alpaca from './alpaca-client';
import { alpacaMarketDataCircuit, alpacaTradingCircuit } from './circuit-breaker';
import { createLogger } from './logger';

const log = createLogger('stocks');

export interface StockOrderRequest {
  symbol: string;
  qty: number;
  side: 'buy' | 'sell';
  type: 'market' | 'limit' | 'stop' | 'stop_limit';
  time_in_force: 'day' | 'gtc' | 'opg' | 'cls' | 'ioc' | 'fok';
  limit_price?: number;
  stop_price?: number;
  extended_hours?: boolean;
  client_order_id?: string;
}

export interface StockOrder {
  id: string;
  symbol: string;
  qty: string;
  side: string;
  type: string;
  time_in_force: string;
  status: string;
  filled_qty: string;
  filled_avg_price: string | null;
  limit_price: string | null;
  stop_price: string | null;
  created_at: string;
}

export interface StockQuote {
  bid: number;
  ask: number;
  last: number;
}

export interface StockBar {
  timestamp: string;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  vwap: number;
}

// --- Validation ---

const VALID_SIDES = ['buy', 'sell'];
const VALID_TYPES = ['market', 'limit', 'stop', 'stop_limit'];
const VALID_TIF = ['day', 'gtc', 'opg', 'cls', 'ioc', 'fok'];
const SYMBOL_REGEX = /^[A-Z]{1,5}$/;

export function validateStockOrder(order: StockOrderRequest): { valid: true } | { valid: false; error: string } {
  if (!order.symbol || !SYMBOL_REGEX.test(order.symbol)) {
    return { valid: false, error: 'Invalid symbol. Must be 1-5 uppercase letters.' };
  }
  if (!order.qty || order.qty <= 0 || !Number.isFinite(order.qty)) {
    return { valid: false, error: 'Quantity must be a positive number.' };
  }
  if (!VALID_SIDES.includes(order.side)) {
    return { valid: false, error: `Invalid side. Must be one of: ${VALID_SIDES.join(', ')}` };
  }
  if (!VALID_TYPES.includes(order.type)) {
    return { valid: false, error: `Invalid type. Must be one of: ${VALID_TYPES.join(', ')}` };
  }
  if (!VALID_TIF.includes(order.time_in_force)) {
    return { valid: false, error: `Invalid time_in_force. Must be one of: ${VALID_TIF.join(', ')}` };
  }
  if ((order.type === 'limit' || order.type === 'stop_limit') && (!order.limit_price || order.limit_price <= 0)) {
    return { valid: false, error: 'limit_price is required for limit and stop_limit orders.' };
  }
  if ((order.type === 'stop' || order.type === 'stop_limit') && (!order.stop_price || order.stop_price <= 0)) {
    return { valid: false, error: 'stop_price is required for stop and stop_limit orders.' };
  }
  return { valid: true };
}

// --- Trading ---

export async function submitStockOrder(order: StockOrderRequest): Promise<StockOrder> {
  const validation = validateStockOrder(order);
  if (!validation.valid) throw new Error(validation.error);

  return alpacaTradingCircuit.execute(async () => {
    log.info('Submitting stock order', { symbol: order.symbol, side: order.side, qty: order.qty });
    const result = await alpaca.createOrder({
      symbol: order.symbol,
      qty: order.qty,
      side: order.side,
      type: order.type,
      time_in_force: order.time_in_force,
      limit_price: order.limit_price,
      stop_price: order.stop_price,
      extended_hours: order.extended_hours,
      client_order_id: order.client_order_id,
    });
    return result as unknown as StockOrder;
  });
}

export async function cancelStockOrder(orderId: string): Promise<boolean> {
  return alpacaTradingCircuit.execute(async () => {
    await alpaca.cancelOrder(orderId);
    return true;
  });
}

// --- Market Data ---

function toNumber(value: unknown): number {
  if (typeof value === 'number') return Number.isFinite(value) ? value : 0;
  if (typeof value === 'string') {
    const parsed = parseFloat(value);
    return Number.isFinite(parsed) ? parsed : 0;
  }
  return 0;
}

export async function getStockQuote(symbol: string): Promise<StockQuote> {
  return alpacaMarketDataCircuit.execute(async () => {
    const client = alpaca as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
    const rawQuote =
      typeof client.getLatestQuote === 'function'
        ? await client.getLatestQuote(symbol)
        : typeof client.lastQuote === 'function'
          ? await client.lastQuote(symbol)
          : null;

    const quote = (rawQuote && typeof rawQuote === 'object' ? rawQuote : {}) as Record<string, unknown>;
    const bid = toNumber(quote.BidPrice ?? quote.bidPrice ?? quote.bidprice);
    const ask = toNumber(quote.AskPrice ?? quote.askPrice ?? quote.askprice);
    const last = toNumber(quote.LastPrice ?? quote.lastPrice ?? quote.lastprice);
    const midpoint = bid > 0 && ask > 0 ? (bid + ask) / 2 : ask || bid || 0;

    return { bid, ask, last: last || midpoint };
  });
}

export async function getStockBars(symbol: string, params: {
  timeframe?: string;
  limit?: number;
} = {}): Promise<StockBar[]> {
  return alpacaMarketDataCircuit.execute(async () => {
    const client = alpaca as unknown as Record<string, (...args: unknown[]) => Promise<unknown>>;
    const timeframe = params.timeframe ?? '5Min';
    const limit = params.limit ?? 100;

    if (typeof client.getBarsV2 === 'function') {
      const bars = await client.getBarsV2(symbol, { timeframe, limit });
      const normalized: StockBar[] = [];
      for await (const bar of bars as AsyncIterable<Record<string, unknown>>) {
        normalized.push({
          timestamp: String(bar.Timestamp ?? bar.timestamp ?? bar.t ?? ''),
          open: toNumber(bar.OpenPrice ?? bar.openPrice ?? bar.o),
          high: toNumber(bar.HighPrice ?? bar.highPrice ?? bar.h),
          low: toNumber(bar.LowPrice ?? bar.lowPrice ?? bar.l),
          close: toNumber(bar.ClosePrice ?? bar.closePrice ?? bar.c),
          volume: toNumber(bar.Volume ?? bar.volume ?? bar.v),
          vwap: toNumber(bar.VWAP ?? bar.vwap ?? bar.vw),
        });
      }
      return normalized;
    }

    return [];
  });
}
