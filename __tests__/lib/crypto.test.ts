import { normalizeCryptoSymbol, validateCryptoOrder } from '@/lib/crypto';

describe('crypto', () => {
  describe('normalizeCryptoSymbol', () => {
    it('normalizes BTC/USD format', () => {
      expect(normalizeCryptoSymbol('BTC/USD')).toBe('BTC/USD');
    });

    it('normalizes btc/usd to uppercase', () => {
      expect(normalizeCryptoSymbol('btc/usd')).toBe('BTC/USD');
    });

    it('converts BTCUSD to BTC/USD', () => {
      expect(normalizeCryptoSymbol('BTCUSD')).toBe('BTC/USD');
    });

    it('converts ETHUSD to ETH/USD', () => {
      expect(normalizeCryptoSymbol('ETHUSD')).toBe('ETH/USD');
    });

    it('handles whitespace', () => {
      expect(normalizeCryptoSymbol('  BTC/USD  ')).toBe('BTC/USD');
    });
  });

  describe('validateCryptoOrder', () => {
    it('accepts valid market order with qty', () => {
      const result = validateCryptoOrder({
        symbol: 'BTC/USD', qty: 0.5, side: 'buy', type: 'market', time_in_force: 'gtc',
      });
      expect(result).toEqual({ valid: true });
    });

    it('accepts valid market order with notional', () => {
      const result = validateCryptoOrder({
        symbol: 'BTC/USD', notional: 1000, side: 'buy', type: 'market', time_in_force: 'gtc',
      });
      expect(result).toEqual({ valid: true });
    });

    it('rejects order with both qty and notional', () => {
      const result = validateCryptoOrder({
        symbol: 'BTC/USD', qty: 0.5, notional: 1000, side: 'buy', type: 'market', time_in_force: 'gtc',
      });
      expect(result.valid).toBe(false);
    });

    it('rejects order with neither qty nor notional', () => {
      const result = validateCryptoOrder({
        symbol: 'BTC/USD', side: 'buy', type: 'market', time_in_force: 'gtc',
      });
      expect(result.valid).toBe(false);
    });

    it('rejects invalid symbol', () => {
      const result = validateCryptoOrder({
        symbol: 'INVALID', qty: 1, side: 'buy', type: 'market', time_in_force: 'gtc',
      });
      expect(result.valid).toBe(false);
    });

    it('accepts BTCUSD format (auto-normalized)', () => {
      const result = validateCryptoOrder({
        symbol: 'BTCUSD', qty: 0.1, side: 'buy', type: 'market', time_in_force: 'gtc',
      });
      expect(result).toEqual({ valid: true });
    });

    it('rejects limit order without price', () => {
      const result = validateCryptoOrder({
        symbol: 'BTC/USD', qty: 0.5, side: 'buy', type: 'limit', time_in_force: 'gtc',
      });
      expect(result.valid).toBe(false);
    });

    it('accepts limit order with price', () => {
      const result = validateCryptoOrder({
        symbol: 'BTC/USD', qty: 0.5, side: 'buy', type: 'limit', time_in_force: 'gtc', limit_price: 50000,
      });
      expect(result).toEqual({ valid: true });
    });

    it('rejects negative quantity', () => {
      const result = validateCryptoOrder({
        symbol: 'BTC/USD', qty: -1, side: 'buy', type: 'market', time_in_force: 'gtc',
      });
      expect(result.valid).toBe(false);
    });

    it('rejects invalid time_in_force', () => {
      const result = validateCryptoOrder({
        symbol: 'BTC/USD', qty: 1, side: 'buy', type: 'market', time_in_force: 'opg' as 'day',
      });
      expect(result.valid).toBe(false);
    });
  });
});
