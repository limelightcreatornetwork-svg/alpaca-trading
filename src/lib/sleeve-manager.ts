import { prisma } from './db';
import { createLogger } from './logger';

const log = createLogger('sleeve-manager');

// --- Validation ---

export function validateAllocation(
  amount: number,
  availableCash: number
): { valid: true } | { valid: false; error: string } {
  if (amount <= 0) return { valid: false, error: 'Allocation amount must be positive' };
  if (amount > availableCash) {
    return { valid: false, error: `Insufficient funds. Available: $${availableCash.toFixed(2)}, requested: $${amount.toFixed(2)}` };
  }
  return { valid: true };
}

export function validateSleeveOrder(
  sleeve: { cashRemaining: number; status: string },
  order: { qty: number; estimatedPrice: number; side: string }
): { valid: true; estimatedCost: number } | { valid: false; error: string } {
  if (sleeve.status !== 'active') {
    return { valid: false, error: `Sleeve is ${sleeve.status}, cannot place orders` };
  }
  if (order.side === 'sell') {
    return { valid: true, estimatedCost: 0 };
  }
  const cost = order.qty * order.estimatedPrice;
  if (cost > sleeve.cashRemaining) {
    return {
      valid: false,
      error: `Insufficient sleeve cash. Available: $${sleeve.cashRemaining.toFixed(2)}, order cost: $${cost.toFixed(2)}`,
    };
  }
  return { valid: true, estimatedCost: cost };
}

export function calculatePositionCost(
  qty: number,
  price: number,
  side: string,
  multiplier: number = 1
): number {
  if (side === 'sell') return 0;
  return qty * price * multiplier;
}

// --- Sleeve CRUD ---

export async function createSleeve(params: {
  name: string;
  allocatedCapital: number;
  strategyId?: string;
}) {
  return prisma.$transaction(async (tx) => {
    const sleeve = await tx.sleeve.create({
      data: {
        name: params.name,
        allocatedCapital: params.allocatedCapital,
        cashRemaining: params.allocatedCapital,
        strategyId: params.strategyId,
      },
    });

    await tx.sleeveTransaction.create({
      data: {
        sleeveId: sleeve.id,
        type: 'allocate',
        amount: params.allocatedCapital,
        description: `Initial allocation of $${params.allocatedCapital.toFixed(2)}`,
      },
    });

    log.info('Sleeve created', { sleeveId: sleeve.id, name: params.name, capital: params.allocatedCapital });
    return sleeve;
  });
}

export async function getSleeves() {
  return prisma.sleeve.findMany({
    include: {
      strategy: true,
      positions: { where: { status: 'open' } },
      _count: { select: { orders: true, transactions: true } },
    },
    orderBy: { createdAt: 'desc' },
  });
}

export async function getSleeve(id: string) {
  return prisma.sleeve.findUnique({
    where: { id },
    include: {
      strategy: true,
      positions: { orderBy: { openedAt: 'desc' } },
      orders: { orderBy: { createdAt: 'desc' }, take: 50 },
      transactions: { orderBy: { createdAt: 'desc' }, take: 50 },
    },
  });
}

export async function allocateToSleeve(sleeveId: string, amount: number) {
  return prisma.$transaction(async (tx) => {
    const sleeve = await tx.sleeve.findUnique({ where: { id: sleeveId } });
    if (!sleeve) throw new Error('Sleeve not found');

    await tx.sleeve.update({
      where: { id: sleeveId },
      data: {
        allocatedCapital: { increment: amount },
        cashRemaining: { increment: amount },
      },
    });

    await tx.sleeveTransaction.create({
      data: {
        sleeveId,
        type: amount > 0 ? 'allocate' : 'deallocate',
        amount,
        description: amount > 0
          ? `Added $${amount.toFixed(2)} to sleeve`
          : `Removed $${Math.abs(amount).toFixed(2)} from sleeve`,
      },
    });

    log.info('Sleeve allocation changed', { sleeveId, amount });
    return tx.sleeve.findUnique({ where: { id: sleeveId } });
  });
}

export async function pauseSleeve(sleeveId: string) {
  return prisma.sleeve.update({
    where: { id: sleeveId },
    data: { status: 'paused' },
  });
}

export async function resumeSleeve(sleeveId: string) {
  return prisma.sleeve.update({
    where: { id: sleeveId },
    data: { status: 'active' },
  });
}

// --- Sleeve Trading ---

export async function recordSleeveOrder(params: {
  sleeveId: string;
  alpacaOrderId: string;
  symbol: string;
  assetClass: string;
  side: string;
  qty: number;
  type: string;
  timeInForce: string;
  limitPrice?: number;
  stopPrice?: number;
  estimatedCost: number;
}) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.sleeveOrder.create({
      data: {
        sleeveId: params.sleeveId,
        alpacaOrderId: params.alpacaOrderId,
        symbol: params.symbol,
        assetClass: params.assetClass,
        side: params.side,
        qty: params.qty,
        type: params.type,
        timeInForce: params.timeInForce,
        limitPrice: params.limitPrice,
        stopPrice: params.stopPrice,
        status: 'pending',
      },
    });

    if (params.side === 'buy' && params.estimatedCost > 0) {
      await tx.sleeve.update({
        where: { id: params.sleeveId },
        data: { cashRemaining: { decrement: params.estimatedCost } },
      });

      await tx.sleeveTransaction.create({
        data: {
          sleeveId: params.sleeveId,
          type: 'buy',
          amount: -params.estimatedCost,
          description: `Reserved $${params.estimatedCost.toFixed(2)} for ${params.side} ${params.qty} ${params.symbol}`,
        },
      });
    }

    return order;
  });
}

export async function recordSleeveFill(params: {
  alpacaOrderId: string;
  filledQty: number;
  filledAvgPrice: number;
}) {
  return prisma.$transaction(async (tx) => {
    const order = await tx.sleeveOrder.findUnique({
      where: { alpacaOrderId: params.alpacaOrderId },
    });
    if (!order) throw new Error(`Order not found: ${params.alpacaOrderId}`);

    await tx.sleeveOrder.update({
      where: { id: order.id },
      data: {
        filledQty: params.filledQty,
        filledAvgPrice: params.filledAvgPrice,
        status: params.filledQty >= order.qty ? 'filled' : 'partially_filled',
      },
    });

    if (order.side === 'buy') {
      const existing = await tx.sleevePosition.findFirst({
        where: { sleeveId: order.sleeveId, symbol: order.symbol, status: 'open' },
      });

      if (existing) {
        const totalQty = existing.qty + params.filledQty;
        const totalCost = (existing.qty * existing.avgEntryPrice) + (params.filledQty * params.filledAvgPrice);
        await tx.sleevePosition.update({
          where: { id: existing.id },
          data: {
            qty: totalQty,
            avgEntryPrice: totalCost / totalQty,
          },
        });
      } else {
        await tx.sleevePosition.create({
          data: {
            sleeveId: order.sleeveId,
            symbol: order.symbol,
            assetClass: order.assetClass,
            side: 'long',
            qty: params.filledQty,
            avgEntryPrice: params.filledAvgPrice,
            alpacaOrderId: params.alpacaOrderId,
          },
        });
      }
    } else {
      const position = await tx.sleevePosition.findFirst({
        where: { sleeveId: order.sleeveId, symbol: order.symbol, status: 'open' },
      });

      if (position) {
        const pnl = (params.filledAvgPrice - position.avgEntryPrice) * params.filledQty;
        const remainingQty = position.qty - params.filledQty;

        if (remainingQty <= 0) {
          await tx.sleevePosition.update({
            where: { id: position.id },
            data: { status: 'closed', closedAt: new Date(), closePnl: pnl, qty: 0 },
          });
        } else {
          await tx.sleevePosition.update({
            where: { id: position.id },
            data: { qty: remainingQty },
          });
        }

        const proceeds = params.filledQty * params.filledAvgPrice;
        await tx.sleeve.update({
          where: { id: order.sleeveId },
          data: {
            cashRemaining: { increment: proceeds },
            realizedPnl: { increment: pnl },
          },
        });

        await tx.sleeveTransaction.create({
          data: {
            sleeveId: order.sleeveId,
            type: 'sell',
            amount: proceeds,
            description: `Sold ${params.filledQty} ${order.symbol} at $${params.filledAvgPrice.toFixed(2)} (P&L: $${pnl.toFixed(2)})`,
          },
        });
      }
    }

    return order;
  });
}

// --- Strategies ---

export async function getStrategies() {
  return prisma.strategy.findMany({
    include: { sleeves: { select: { id: true, name: true, status: true, allocatedCapital: true, realizedPnl: true } } },
    orderBy: { createdAt: 'desc' },
  });
}

export async function createStrategy(params: { name: string; description?: string; config?: string }) {
  return prisma.strategy.create({ data: params });
}
