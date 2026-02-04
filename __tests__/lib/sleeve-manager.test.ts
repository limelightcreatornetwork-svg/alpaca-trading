const mockPrisma = {
  sleeve: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  sleevePosition: {
    findMany: jest.fn(),
    findFirst: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  sleeveOrder: {
    create: jest.fn(),
    update: jest.fn(),
    findUnique: jest.fn(),
    findMany: jest.fn(),
  },
  sleeveTransaction: {
    create: jest.fn(),
    findMany: jest.fn(),
  },
  strategy: {
    findMany: jest.fn(),
    create: jest.fn(),
  },
  $transaction: jest.fn((fn: (tx: unknown) => Promise<unknown>) => fn(mockPrisma)),
};

jest.mock('@/lib/db', () => ({ prisma: mockPrisma }));
jest.mock('@/lib/logger', () => ({
  createLogger: () => ({
    debug: jest.fn(),
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    child: jest.fn(),
  }),
}));

import {
  validateAllocation,
  validateSleeveOrder,
  calculatePositionCost,
} from '@/lib/sleeve-manager';

describe('sleeve-manager', () => {
  describe('validateAllocation', () => {
    it('accepts valid allocation', () => {
      const result = validateAllocation(10000, 50000);
      expect(result).toEqual({ valid: true });
    });

    it('rejects zero amount', () => {
      const result = validateAllocation(0, 50000);
      expect(result.valid).toBe(false);
    });

    it('rejects negative amount', () => {
      const result = validateAllocation(-1000, 50000);
      expect(result.valid).toBe(false);
    });

    it('rejects amount exceeding available cash', () => {
      const result = validateAllocation(60000, 50000);
      expect(result.valid).toBe(false);
    });
  });

  describe('validateSleeveOrder', () => {
    it('accepts order within sleeve cash', () => {
      const result = validateSleeveOrder(
        { cashRemaining: 10000, status: 'active' },
        { qty: 10, estimatedPrice: 150, side: 'buy' }
      );
      expect(result).toEqual({ valid: true, estimatedCost: 1500 });
    });

    it('rejects order exceeding sleeve cash', () => {
      const result = validateSleeveOrder(
        { cashRemaining: 1000, status: 'active' },
        { qty: 10, estimatedPrice: 150, side: 'buy' }
      );
      expect(result.valid).toBe(false);
    });

    it('rejects order on paused sleeve', () => {
      const result = validateSleeveOrder(
        { cashRemaining: 10000, status: 'paused' },
        { qty: 10, estimatedPrice: 150, side: 'buy' }
      );
      expect(result.valid).toBe(false);
    });

    it('allows sell orders regardless of cash', () => {
      const result = validateSleeveOrder(
        { cashRemaining: 0, status: 'active' },
        { qty: 10, estimatedPrice: 150, side: 'sell' }
      );
      expect(result).toEqual({ valid: true, estimatedCost: 0 });
    });
  });

  describe('calculatePositionCost', () => {
    it('calculates stock buy cost', () => {
      expect(calculatePositionCost(10, 150, 'buy')).toBe(1500);
    });

    it('returns 0 for sells', () => {
      expect(calculatePositionCost(10, 150, 'sell')).toBe(0);
    });

    it('calculates options cost with multiplier', () => {
      expect(calculatePositionCost(1, 5.50, 'buy', 100)).toBe(550);
    });
  });
});
