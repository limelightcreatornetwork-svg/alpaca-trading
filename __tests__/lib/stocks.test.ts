import { validateStockOrder } from '@/lib/stocks';

describe('stocks', () => {
  describe('validateStockOrder', () => {
    it('accepts a valid market order', () => {
      const result = validateStockOrder({
        symbol: 'AAPL', qty: 10, side: 'buy', type: 'market', time_in_force: 'day',
      });
      expect(result).toEqual({ valid: true });
    });

    it('rejects invalid symbol', () => {
      const result = validateStockOrder({
        symbol: 'invalid!', qty: 10, side: 'buy', type: 'market', time_in_force: 'day',
      });
      expect(result.valid).toBe(false);
    });

    it('rejects zero quantity', () => {
      const result = validateStockOrder({
        symbol: 'AAPL', qty: 0, side: 'buy', type: 'market', time_in_force: 'day',
      });
      expect(result.valid).toBe(false);
    });

    it('rejects negative quantity', () => {
      const result = validateStockOrder({
        symbol: 'AAPL', qty: -5, side: 'buy', type: 'market', time_in_force: 'day',
      });
      expect(result.valid).toBe(false);
    });

    it('rejects invalid side', () => {
      const result = validateStockOrder({
        symbol: 'AAPL', qty: 10, side: 'hold' as 'buy', type: 'market', time_in_force: 'day',
      });
      expect(result.valid).toBe(false);
    });

    it('rejects limit order without limit_price', () => {
      const result = validateStockOrder({
        symbol: 'AAPL', qty: 10, side: 'buy', type: 'limit', time_in_force: 'day',
      });
      expect(result.valid).toBe(false);
    });

    it('accepts limit order with limit_price', () => {
      const result = validateStockOrder({
        symbol: 'AAPL', qty: 10, side: 'buy', type: 'limit', time_in_force: 'day', limit_price: 150,
      });
      expect(result).toEqual({ valid: true });
    });

    it('rejects stop order without stop_price', () => {
      const result = validateStockOrder({
        symbol: 'AAPL', qty: 10, side: 'sell', type: 'stop', time_in_force: 'day',
      });
      expect(result.valid).toBe(false);
    });
  });
});
