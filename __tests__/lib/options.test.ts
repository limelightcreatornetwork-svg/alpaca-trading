import { parseOptionSymbol, buildOptionSymbol, validateOptionsOrder } from '@/lib/options';

describe('options', () => {
  describe('parseOptionSymbol', () => {
    it('parses a call option symbol', () => {
      const result = parseOptionSymbol('AAPL240119C00150000');
      expect(result).toEqual({
        underlying: 'AAPL',
        expiration: '2024-01-19',
        type: 'call',
        strike: 150,
      });
    });

    it('parses a put option symbol', () => {
      const result = parseOptionSymbol('TSLA250321P00200000');
      expect(result).toEqual({
        underlying: 'TSLA',
        expiration: '2025-03-21',
        type: 'put',
        strike: 200,
      });
    });

    it('returns null for invalid symbol', () => {
      expect(parseOptionSymbol('INVALID')).toBeNull();
      expect(parseOptionSymbol('')).toBeNull();
    });
  });

  describe('buildOptionSymbol', () => {
    it('builds a call option symbol', () => {
      expect(buildOptionSymbol('AAPL', '2024-01-19', 'call', 150)).toBe('AAPL240119C00150000');
    });

    it('builds a put option symbol', () => {
      expect(buildOptionSymbol('TSLA', '2025-03-21', 'put', 200)).toBe('TSLA250321P00200000');
    });
  });

  describe('validateOptionsOrder', () => {
    it('accepts a valid market order', () => {
      const result = validateOptionsOrder({
        symbol: 'AAPL240119C00150000', qty: 1, side: 'buy', type: 'market', time_in_force: 'day',
      });
      expect(result).toEqual({ valid: true });
    });

    it('rejects invalid OCC symbol', () => {
      const result = validateOptionsOrder({
        symbol: 'AAPL', qty: 1, side: 'buy', type: 'market', time_in_force: 'day',
      });
      expect(result.valid).toBe(false);
    });

    it('rejects fractional quantity', () => {
      const result = validateOptionsOrder({
        symbol: 'AAPL240119C00150000', qty: 1.5, side: 'buy', type: 'market', time_in_force: 'day',
      });
      expect(result.valid).toBe(false);
    });

    it('rejects limit order without price', () => {
      const result = validateOptionsOrder({
        symbol: 'AAPL240119C00150000', qty: 1, side: 'buy', type: 'limit', time_in_force: 'day',
      });
      expect(result.valid).toBe(false);
    });
  });
});
