// Test that the module exports all expected functions
describe('account module exports', () => {
  let accountModule: Record<string, unknown>;

  beforeAll(() => {
    // Mock alpaca-client before importing
    jest.mock('@/lib/alpaca-client', () => ({
      __esModule: true,
      default: {
        getAccount: jest.fn(),
        getPositions: jest.fn(),
        getOrders: jest.fn(),
        cancelOrder: jest.fn(),
        cancelAllOrders: jest.fn(),
        getClock: jest.fn(),
      },
    }));
    jest.mock('@/lib/circuit-breaker', () => ({
      alpacaTradingCircuit: { execute: jest.fn((fn: () => Promise<unknown>) => fn()) },
      alpacaMarketDataCircuit: { execute: jest.fn((fn: () => Promise<unknown>) => fn()) },
    }));
    accountModule = require('@/lib/account');
  });

  it('exports getAccount', () => {
    expect(typeof accountModule.getAccount).toBe('function');
  });

  it('exports getPositions', () => {
    expect(typeof accountModule.getPositions).toBe('function');
  });

  it('exports getOrders', () => {
    expect(typeof accountModule.getOrders).toBe('function');
  });

  it('exports cancelOrder', () => {
    expect(typeof accountModule.cancelOrder).toBe('function');
  });

  it('exports cancelAllOrders', () => {
    expect(typeof accountModule.cancelAllOrders).toBe('function');
  });

  it('exports isMarketOpen', () => {
    expect(typeof accountModule.isMarketOpen).toBe('function');
  });
});
