import alpaca from './alpaca-client';
import { alpacaTradingCircuit, alpacaMarketDataCircuit } from './circuit-breaker';

export interface AlpacaAccount {
  id: string;
  status: string;
  currency: string;
  buying_power: string;
  cash: string;
  portfolio_value: string;
  equity: string;
  last_equity: string;
  long_market_value: string;
  short_market_value: string;
  initial_margin: string;
  maintenance_margin: string;
  daytrade_count: number;
  pattern_day_trader: boolean;
}

export interface AlpacaPosition {
  asset_id: string;
  symbol: string;
  exchange: string;
  asset_class: string;
  qty: string;
  avg_entry_price: string;
  side: string;
  market_value: string;
  cost_basis: string;
  unrealized_pl: string;
  unrealized_plpc: string;
  current_price: string;
  lastday_price: string;
  change_today: string;
}

export interface AlpacaOrder {
  id: string;
  client_order_id: string;
  created_at: string;
  updated_at: string;
  submitted_at: string;
  filled_at: string | null;
  symbol: string;
  qty: string;
  filled_qty: string;
  type: string;
  side: string;
  time_in_force: string;
  limit_price: string | null;
  stop_price: string | null;
  filled_avg_price: string | null;
  status: string;
}

export async function getAccount(): Promise<AlpacaAccount> {
  return alpacaMarketDataCircuit.execute(async () => {
    const account = await alpaca.getAccount();
    return account as AlpacaAccount;
  });
}

export async function getPositions(): Promise<AlpacaPosition[]> {
  return alpacaMarketDataCircuit.execute(async () => {
    const positions = await alpaca.getPositions();
    return positions as AlpacaPosition[];
  });
}

export async function getOrders(status: 'open' | 'closed' | 'all' = 'open'): Promise<AlpacaOrder[]> {
  return alpacaTradingCircuit.execute(async () => {
    const orders = await alpaca.getOrders({
      status,
      limit: 100,
      until: undefined,
      after: undefined,
      direction: undefined,
      nested: undefined,
      symbols: undefined,
    } as Parameters<typeof alpaca.getOrders>[0]);
    return orders as AlpacaOrder[];
  });
}

export async function cancelOrder(orderId: string): Promise<boolean> {
  return alpacaTradingCircuit.execute(async () => {
    await alpaca.cancelOrder(orderId);
    return true;
  });
}

export async function cancelAllOrders(): Promise<{ cancelled: number }> {
  return alpacaTradingCircuit.execute(async () => {
    const orders = await alpaca.cancelAllOrders();
    return { cancelled: Array.isArray(orders) ? orders.length : 0 };
  });
}

export async function isMarketOpen(): Promise<boolean> {
  try {
    return await alpacaMarketDataCircuit.execute(async () => {
      const clock = await alpaca.getClock();
      return clock.is_open;
    });
  } catch {
    return false;
  }
}

export async function getMarketClock(): Promise<{
  is_open: boolean;
  next_open: string;
  next_close: string;
  timestamp: string;
}> {
  return alpacaMarketDataCircuit.execute(async () => {
    const clock = await alpaca.getClock();
    return {
      is_open: clock.is_open,
      next_open: clock.next_open,
      next_close: clock.next_close,
      timestamp: clock.timestamp,
    };
  });
}
