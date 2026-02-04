declare module '@alpacahq/alpaca-trade-api' {
  interface AlpacaConfig {
    keyId: string;
    secretKey: string;
    paper: boolean;
    baseUrl?: string;
  }

  interface AlpacaOrder {
    id: string;
    client_order_id: string;
    created_at: string;
    updated_at: string;
    submitted_at: string;
    filled_at: string | null;
    expired_at: string | null;
    canceled_at: string | null;
    failed_at: string | null;
    asset_id: string;
    symbol: string;
    asset_class: string;
    qty: string;
    filled_qty: string;
    filled_avg_price: string | null;
    order_class: string;
    order_type: string;
    type: string;
    side: string;
    time_in_force: string;
    limit_price: string | null;
    stop_price: string | null;
    status: string;
    [key: string]: unknown;
  }

  class Alpaca {
    constructor(config: AlpacaConfig);
    getAccount(): Promise<Record<string, unknown>>;
    getPositions(): Promise<Record<string, unknown>[]>;
    getOrders(params?: Record<string, unknown>): Promise<AlpacaOrder[]>;
    createOrder(params: Record<string, unknown>): Promise<AlpacaOrder>;
    cancelOrder(orderId: string): Promise<void>;
    cancelAllOrders(): Promise<unknown>;
    getClock(): Promise<Record<string, unknown>>;
    getLatestTrade(params: { symbol: string }): Promise<Record<string, unknown>>;
    getLatestQuote(params: { symbol: string }): Promise<Record<string, unknown>>;
    getBarsV2(symbol: string, params: Record<string, unknown>): AsyncIterable<Record<string, unknown>>;
    getLatestCryptoTrade(params: { symbol: string }): Promise<Record<string, unknown>>;
    getLatestCryptoQuote(params: { symbol: string }): Promise<Record<string, unknown>>;
    getCryptoBars(symbol: string, params: Record<string, unknown>): AsyncIterable<Record<string, unknown>>;
  }

  export = Alpaca;
}
