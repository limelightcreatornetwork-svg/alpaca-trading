# Alpaca Trading - Full Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a modular paper trading system with virtual "sleeves" that isolate strategies from each other, each with its own capital allocation, P&L tracking, and positions — backed by a dark terminal-style dashboard.

**Architecture:** Next.js App Router + TypeScript. Single Alpaca paper trading account with soft isolation via a sleeve ledger system in SQLite. Each sleeve gets allocated capital that grows/shrinks with its trades. Trading modules (stocks, options, crypto) all route through sleeves. Dashboard uses React with Tailwind CSS in a dark Bloomberg-terminal aesthetic.

**Tech Stack:** Next.js 16, TypeScript 5, @alpacahq/alpaca-trade-api ^1.4.2, Prisma 7 + SQLite, Tailwind CSS 4, Jest 30

---

## Task 1: Project Scaffolding

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `next.config.ts`
- Create: `.env.example`
- Create: `.gitignore`
- Create: `jest.config.ts`
- Create: `postcss.config.mjs`

**Step 1: Create package.json**

```json
{
  "name": "alpaca-trading",
  "version": "0.1.0",
  "private": true,
  "scripts": {
    "dev": "next dev",
    "build": "prisma generate && next build",
    "start": "next start",
    "lint": "eslint",
    "test": "jest",
    "test:coverage": "jest --coverage",
    "db:push": "prisma db push",
    "db:studio": "prisma studio",
    "postinstall": "prisma generate"
  },
  "dependencies": {
    "@alpacahq/alpaca-trade-api": "^1.4.2",
    "@prisma/client": "^7.3.0",
    "next": "16.1.6",
    "react": "19.2.3",
    "react-dom": "19.2.3"
  },
  "devDependencies": {
    "@tailwindcss/postcss": "^4",
    "@types/jest": "^30.0.0",
    "@types/node": "^20",
    "@types/react": "^19",
    "@types/react-dom": "^19",
    "eslint": "^9",
    "eslint-config-next": "16.1.6",
    "jest": "^30.2.0",
    "prisma": "^7.3.0",
    "tailwindcss": "^4",
    "ts-jest": "^29.4.6",
    "typescript": "^5"
  }
}
```

**Step 2: Create tsconfig.json**

```json
{
  "compilerOptions": {
    "target": "ES2017",
    "lib": ["dom", "dom.iterable", "esnext"],
    "allowJs": true,
    "skipLibCheck": true,
    "strict": true,
    "noEmit": true,
    "esModuleInterop": true,
    "module": "esnext",
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "jsx": "react-jsx",
    "incremental": true,
    "plugins": [{ "name": "next" }],
    "paths": { "@/*": ["./src/*"] }
  },
  "include": ["next-env.d.ts", "**/*.ts", "**/*.tsx", ".next/types/**/*.ts"],
  "exclude": ["node_modules"]
}
```

**Step 3: Create next.config.ts**

```typescript
import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  serverExternalPackages: ['@prisma/client'],
};

export default nextConfig;
```

**Step 4: Create .env.example**

```
# Alpaca API (REQUIRED)
# Get paper trading keys at https://app.alpaca.markets/paper/dashboard/overview
ALPACA_API_KEY=your_alpaca_api_key
ALPACA_API_SECRET=your_alpaca_api_secret

# Paper trading (default: true)
ALPACA_PAPER=true

# Database (SQLite — auto-created)
DATABASE_URL="file:./dev.db"

# API Authentication (OPTIONAL)
# TRADING_API_KEY=your_secure_api_key_here

# Logging (OPTIONAL)
# LOG_LEVEL=info
```

**Step 5: Create .gitignore**

```
node_modules/
.next/
.env
.env.local
*.tsbuildinfo
prisma/dev.db
prisma/dev.db-journal
```

**Step 6: Create jest.config.ts**

```typescript
import type { Config } from 'jest';

const config: Config = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/__tests__'],
  moduleNameMapper: {
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  transform: {
    '^.+\\.tsx?$': ['ts-jest', { tsconfig: 'tsconfig.json' }],
  },
};

export default config;
```

**Step 7: Create postcss.config.mjs**

```javascript
const config = {
  plugins: {
    "@tailwindcss/postcss": {},
  },
};

export default config;
```

**Step 8: Install dependencies and init git**

Run: `cd /Users/chenagent/Projects/alpaca-trading && git init && npm install`
Expected: Clean install

**Step 9: Commit**

```bash
git add -A
git commit -m "feat: scaffold alpaca-trading project with Prisma + Tailwind"
```

---

## Task 2: Logger and Circuit Breaker

Copy proven infrastructure from the parent HFT project.

**Files:**
- Create: `src/lib/logger.ts`
- Create: `src/lib/circuit-breaker.ts`
- Create: `__tests__/lib/circuit-breaker.test.ts`

**Step 1: Write the failing test for CircuitBreaker**

```typescript
// __tests__/lib/circuit-breaker.test.ts
import { CircuitBreaker, CircuitOpenError } from '@/lib/circuit-breaker';

describe('CircuitBreaker', () => {
  it('passes through when closed', async () => {
    const cb = new CircuitBreaker('test', { failureThreshold: 2, cooldownMs: 100 });
    const result = await cb.execute(async () => 'ok');
    expect(result).toBe('ok');
    expect(cb.getState()).toBe('CLOSED');
  });

  it('opens after consecutive failures exceed threshold', async () => {
    const cb = new CircuitBreaker('test', { failureThreshold: 2, cooldownMs: 100 });
    const fail = () => cb.execute(async () => { throw new Error('fail'); });
    await expect(fail()).rejects.toThrow('fail');
    await expect(fail()).rejects.toThrow('fail');
    expect(cb.getState()).toBe('OPEN');
  });

  it('rejects immediately when open', async () => {
    const cb = new CircuitBreaker('test', { failureThreshold: 1, cooldownMs: 60000 });
    await expect(cb.execute(async () => { throw new Error('fail'); })).rejects.toThrow();
    await expect(cb.execute(async () => 'ok')).rejects.toThrow(CircuitOpenError);
  });

  it('transitions to half-open after cooldown', async () => {
    const cb = new CircuitBreaker('test', { failureThreshold: 1, cooldownMs: 50 });
    await expect(cb.execute(async () => { throw new Error('fail'); })).rejects.toThrow();
    expect(cb.getState()).toBe('OPEN');
    await new Promise(r => setTimeout(r, 60));
    expect(cb.getState()).toBe('HALF_OPEN');
  });

  it('closes again on success after half-open', async () => {
    const cb = new CircuitBreaker('test', { failureThreshold: 1, cooldownMs: 50 });
    await expect(cb.execute(async () => { throw new Error('fail'); })).rejects.toThrow();
    await new Promise(r => setTimeout(r, 60));
    const result = await cb.execute(async () => 'recovered');
    expect(result).toBe('recovered');
    expect(cb.getState()).toBe('CLOSED');
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx jest __tests__/lib/circuit-breaker.test.ts --no-cache`
Expected: FAIL — module not found

**Step 3: Create src/lib/logger.ts**

Copy verbatim from `/Users/chenagent/Projects/hft-trading/src/lib/logger.ts`.

**Step 4: Create src/lib/circuit-breaker.ts**

Copy verbatim from `/Users/chenagent/Projects/hft-trading/src/lib/circuit-breaker.ts`.

**Step 5: Run test to verify it passes**

Run: `npx jest __tests__/lib/circuit-breaker.test.ts --no-cache`
Expected: PASS (5 tests)

**Step 6: Commit**

```bash
git add src/lib/logger.ts src/lib/circuit-breaker.ts __tests__/lib/circuit-breaker.test.ts
git commit -m "feat: add logger and circuit breaker"
```

---

## Task 3: Environment Config and Alpaca Client

**Files:**
- Create: `src/lib/env.ts`
- Create: `src/lib/alpaca-client.ts`
- Create: `__tests__/lib/env.test.ts`

**Step 1: Write the failing test for env**

```typescript
// __tests__/lib/env.test.ts
describe('env', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it('getRequiredEnv throws when missing', () => {
    const { getRequiredEnv } = require('@/lib/env');
    expect(() => getRequiredEnv('NONEXISTENT_VAR')).toThrow('Missing required environment variable');
  });

  it('getRequiredEnv returns value when set', () => {
    process.env.TEST_VAR = 'hello';
    const { getRequiredEnv } = require('@/lib/env');
    expect(getRequiredEnv('TEST_VAR')).toBe('hello');
  });

  it('getBooleanEnv defaults to false', () => {
    const { getBooleanEnv } = require('@/lib/env');
    expect(getBooleanEnv('UNSET_BOOL')).toBe(false);
  });

  it('getBooleanEnv parses true', () => {
    process.env.MY_BOOL = 'true';
    const { getBooleanEnv } = require('@/lib/env');
    expect(getBooleanEnv('MY_BOOL')).toBe(true);
  });

  it('alpacaConfig defaults to paper trading', () => {
    process.env.ALPACA_API_KEY = 'test-key';
    process.env.ALPACA_API_SECRET = 'test-secret';
    delete process.env.ALPACA_PAPER;
    const { alpacaConfig } = require('@/lib/env');
    expect(alpacaConfig.isPaper).toBe(true);
    expect(alpacaConfig.baseUrl).toBe('https://paper-api.alpaca.markets');
  });

  it('alpacaConfig uses live URL when ALPACA_PAPER=false', () => {
    process.env.ALPACA_API_KEY = 'test-key';
    process.env.ALPACA_API_SECRET = 'test-secret';
    process.env.ALPACA_PAPER = 'false';
    const { alpacaConfig } = require('@/lib/env');
    expect(alpacaConfig.isPaper).toBe(false);
    expect(alpacaConfig.baseUrl).toBe('https://api.alpaca.markets');
  });
});
```

**Step 2: Run test — expected FAIL**

**Step 3: Create src/lib/env.ts**

```typescript
import { createLogger } from './logger';

export function getRequiredEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(
      `Missing required environment variable: ${name}. ` +
      `Please set it in your .env file or environment.`
    );
  }
  return value;
}

export function getOptionalEnv(name: string, defaultValue: string): string {
  return process.env[name] || defaultValue;
}

export function getBooleanEnv(name: string, defaultValue: boolean = false): boolean {
  const value = process.env[name];
  if (!value) return defaultValue;
  return value.toLowerCase() === 'true' || value === '1';
}

export function getNumericEnv(name: string, defaultValue: number): number {
  const value = process.env[name];
  if (!value) return defaultValue;
  const parsed = parseFloat(value);
  if (isNaN(parsed)) {
    createLogger('env').warn('Invalid numeric env var', { name, value, defaultValue });
    return defaultValue;
  }
  return parsed;
}

export const alpacaConfig = {
  get apiKey(): string { return getRequiredEnv('ALPACA_API_KEY'); },
  get apiSecret(): string { return getRequiredEnv('ALPACA_API_SECRET'); },
  get isPaper(): boolean { return getBooleanEnv('ALPACA_PAPER', true); },
  get baseUrl(): string {
    return getOptionalEnv(
      'ALPACA_BASE_URL',
      getBooleanEnv('ALPACA_PAPER', true)
        ? 'https://paper-api.alpaca.markets'
        : 'https://api.alpaca.markets'
    );
  },
  get dataUrl(): string {
    return getOptionalEnv('ALPACA_DATA_URL', 'https://data.alpaca.markets');
  },
} as const;
```

**Step 4: Create src/lib/alpaca-client.ts**

```typescript
import Alpaca from '@alpacahq/alpaca-trade-api';
import { alpacaConfig } from './env';

const alpaca = new Alpaca({
  keyId: alpacaConfig.apiKey,
  secretKey: alpacaConfig.apiSecret,
  paper: alpacaConfig.isPaper,
  baseUrl: alpacaConfig.baseUrl,
});

export default alpaca;

export async function alpacaFetch<T>(url: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const response = await fetch(url, {
    method: options.method || 'GET',
    headers: {
      'APCA-API-KEY-ID': alpacaConfig.apiKey,
      'APCA-API-SECRET-KEY': alpacaConfig.apiSecret,
      'Content-Type': 'application/json',
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  if (!response.ok) {
    const error = await response.text();
    throw new Error(`Alpaca API error (${response.status}): ${error}`);
  }
  return response.json();
}
```

**Step 5: Run test — expected PASS (6 tests)**

**Step 6: Commit**

```bash
git add src/lib/env.ts src/lib/alpaca-client.ts __tests__/lib/env.test.ts
git commit -m "feat: add environment config and Alpaca client"
```

---

## Task 4: Database Schema (Prisma + SQLite)

**Files:**
- Create: `prisma/schema.prisma`
- Create: `src/lib/db.ts`

**Step 1: Create prisma/schema.prisma**

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "sqlite"
  url      = env("DATABASE_URL")
}

// A named strategy (e.g., "momentum", "mean-reversion")
model Strategy {
  id          String   @id @default(cuid())
  name        String   @unique
  description String?
  enabled     Boolean  @default(true)
  config      String?  // JSON blob for strategy-specific settings
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt
  sleeves     Sleeve[]
}

// Virtual sub-account with its own capital allocation
model Sleeve {
  id               String   @id @default(cuid())
  name             String   @unique
  strategyId       String?
  strategy         Strategy? @relation(fields: [strategyId], references: [id])
  allocatedCapital Float    // Total capital assigned to this sleeve
  cashRemaining    Float    // Available cash = allocated - open positions + realized P&L
  realizedPnl      Float    @default(0)
  status           String   @default("active") // active, paused, closed
  createdAt        DateTime @default(now())
  updatedAt        DateTime @updatedAt
  positions        SleevePosition[]
  orders           SleeveOrder[]
  transactions     SleeveTransaction[]
}

// Position tracked per sleeve
model SleevePosition {
  id            String    @id @default(cuid())
  sleeveId      String
  sleeve        Sleeve    @relation(fields: [sleeveId], references: [id])
  symbol        String
  assetClass    String    // us_equity, option, crypto
  side          String    // long, short
  qty           Float
  avgEntryPrice Float
  currentPrice  Float?
  unrealizedPnl Float?
  status        String    @default("open") // open, closed
  openedAt      DateTime  @default(now())
  closedAt      DateTime?
  closePnl      Float?
  alpacaOrderId String?

  @@index([sleeveId, status])
  @@index([symbol])
}

// Order tracked per sleeve
model SleeveOrder {
  id             String   @id @default(cuid())
  sleeveId       String
  sleeve         Sleeve   @relation(fields: [sleeveId], references: [id])
  alpacaOrderId  String?  @unique
  symbol         String
  assetClass     String   // us_equity, option, crypto
  side           String
  qty            Float
  type           String   // market, limit, stop, stop_limit
  timeInForce    String
  limitPrice     Float?
  stopPrice      Float?
  filledQty      Float?
  filledAvgPrice Float?
  status         String   @default("pending") // pending, filled, partially_filled, canceled, failed
  createdAt      DateTime @default(now())
  updatedAt      DateTime @updatedAt

  @@index([sleeveId, status])
}

// Ledger entries for cash movements in/out of sleeves
model SleeveTransaction {
  id          String   @id @default(cuid())
  sleeveId    String
  sleeve      Sleeve   @relation(fields: [sleeveId], references: [id])
  type        String   // allocate, deallocate, buy, sell, dividend, adjustment
  amount      Float    // positive = money in, negative = money out
  description String?
  createdAt   DateTime @default(now())
}
```

**Step 2: Create src/lib/db.ts**

```typescript
import { PrismaClient } from '@prisma/client';

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient | undefined };

export const prisma = globalForPrisma.prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
```

**Step 3: Create .env with DATABASE_URL**

```
DATABASE_URL="file:./dev.db"
```

**Step 4: Push schema to SQLite**

Run: `npx prisma db push`
Expected: SQLite database created at `prisma/dev.db`

Run: `npx prisma generate`
Expected: Prisma Client generated

**Step 5: Commit**

```bash
git add prisma/schema.prisma src/lib/db.ts
git commit -m "feat: add Prisma schema with sleeve system (SQLite)"
```

---

## Task 5: API Auth Middleware

**Files:**
- Create: `src/lib/api-auth.ts`
- Create: `__tests__/lib/api-auth.test.ts`

**Step 1: Write the failing test**

```typescript
// __tests__/lib/api-auth.test.ts
class MockHeaders {
  private headers: Record<string, string> = {};
  constructor(init?: Record<string, string>) { if (init) this.headers = init; }
  get(key: string) { return this.headers[key.toLowerCase()] ?? null; }
  set(key: string, value: string) { this.headers[key.toLowerCase()] = value; }
}

class MockNextRequest {
  headers: MockHeaders;
  constructor(url: string, init?: { headers?: Record<string, string> }) {
    this.headers = new MockHeaders(
      init?.headers
        ? Object.fromEntries(Object.entries(init.headers).map(([k, v]) => [k.toLowerCase(), v]))
        : {}
    );
  }
}

jest.mock('next/server', () => ({
  NextRequest: MockNextRequest,
  NextResponse: {
    json: (body: unknown, init?: { status?: number }) => ({
      body, status: init?.status ?? 200, headers: new MockHeaders(),
    }),
  },
}));

describe('api-auth', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv, NODE_ENV: 'test' };
  });

  afterAll(() => { process.env = originalEnv; });

  it('allows requests when no API key configured', () => {
    delete process.env.TRADING_API_KEY;
    const { authenticateRequest } = require('@/lib/api-auth');
    const req = new MockNextRequest('http://localhost/api/test');
    expect(authenticateRequest(req).authenticated).toBe(true);
  });

  it('rejects wrong API key', () => {
    process.env.TRADING_API_KEY = 'correct';
    const { authenticateRequest } = require('@/lib/api-auth');
    const req = new MockNextRequest('http://localhost/api/test', { headers: { 'X-API-Key': 'wrong' } });
    expect(authenticateRequest(req).authenticated).toBe(false);
  });

  it('accepts correct X-API-Key', () => {
    process.env.TRADING_API_KEY = 'correct';
    const { authenticateRequest } = require('@/lib/api-auth');
    const req = new MockNextRequest('http://localhost/api/test', { headers: { 'X-API-Key': 'correct' } });
    expect(authenticateRequest(req).authenticated).toBe(true);
  });

  it('accepts correct Bearer token', () => {
    process.env.TRADING_API_KEY = 'correct';
    const { authenticateRequest } = require('@/lib/api-auth');
    const req = new MockNextRequest('http://localhost/api/test', { headers: { 'Authorization': 'Bearer correct' } });
    expect(authenticateRequest(req).authenticated).toBe(true);
  });
});
```

**Step 2: Run test — expected FAIL**

**Step 3: Create src/lib/api-auth.ts**

Same implementation as original plan (uses `TRADING_API_KEY` env var, rate limiting, `withAuth` HOF). Copy from original plan Task 4.

**Step 4: Run test — expected PASS (4 tests)**

**Step 5: Commit**

```bash
git add src/lib/api-auth.ts __tests__/lib/api-auth.test.ts
git commit -m "feat: add API authentication middleware"
```

---

## Task 6: Stock Trading Module

Same as original plan Task 5. Validation + trading + market data for stocks.

**Files:** `src/lib/stocks.ts`, `__tests__/lib/stocks.test.ts`

Tests: 8 (validateStockOrder). Implementation: submitStockOrder, cancelStockOrder, getStockQuote, getStockBars.

**Commit:** `git commit -m "feat: add stock trading module"`

---

## Task 7: Options Trading Module

Same as original plan Task 6. Validation + trading + chain lookup + Greeks.

**Files:** `src/lib/options.ts`, `__tests__/lib/options.test.ts`

Tests: 8 (parseOptionSymbol, buildOptionSymbol, validateOptionsOrder). Implementation: submitOptionsOrder, exerciseOption, getOptionsChain, getOptionsSnapshots.

**Commit:** `git commit -m "feat: add options trading module"`

---

## Task 8: Crypto Trading Module

Same as original plan Task 7. Validation + trading + crypto market data via REST.

**Files:** `src/lib/crypto.ts`, `__tests__/lib/crypto.test.ts`

Tests: 10 (normalizeCryptoSymbol, validateCryptoOrder). Implementation: submitCryptoOrder, getCryptoQuote, getCryptoBars.

**Commit:** `git commit -m "feat: add crypto trading module"`

---

## Task 9: Account Module

Same as original plan Task 8. Wraps Alpaca SDK for account, positions, orders.

**Files:** `src/lib/account.ts`, `__tests__/lib/account.test.ts`

Tests: 6 (module exports). Implementation: getAccount, getPositions, getOrders, cancelOrder, cancelAllOrders, isMarketOpen.

**Commit:** `git commit -m "feat: add account module"`

---

## Task 10: Sleeve Manager — Core Logic

This is the heart of the system. The sleeve manager enforces capital isolation.

**Files:**
- Create: `src/lib/sleeve-manager.ts`
- Create: `__tests__/lib/sleeve-manager.test.ts`

**Step 1: Write the failing test**

```typescript
// __tests__/lib/sleeve-manager.test.ts

// Mock Prisma
const mockPrisma = {
  sleeve: {
    findUnique: jest.fn(),
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  sleevePosition: {
    findMany: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
  },
  sleeveOrder: {
    create: jest.fn(),
    update: jest.fn(),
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
```

**Step 2: Run test — expected FAIL**

**Step 3: Create src/lib/sleeve-manager.ts**

```typescript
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

    // Reserve cash for buy orders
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
      // Create or update position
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
      // Sell — close position, calculate P&L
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

        // Credit proceeds + P&L to sleeve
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
```

**Step 4: Run test — expected PASS (9 tests)**

**Step 5: Commit**

```bash
git add src/lib/sleeve-manager.ts __tests__/lib/sleeve-manager.test.ts
git commit -m "feat: add sleeve manager with capital isolation"
```

---

## Task 11: API Routes — Account, Positions, Orders, Market Clock

Same as original plan Task 9. Four route files wrapping the account module.

**Files:**
- `src/app/api/account/route.ts`
- `src/app/api/positions/route.ts`
- `src/app/api/orders/route.ts`
- `src/app/api/market/clock/route.ts`

**Commit:** `git commit -m "feat: add account, positions, orders, and market clock API routes"`

---

## Task 12: API Routes — Sleeves

**Files:**
- Create: `src/app/api/sleeves/route.ts`
- Create: `src/app/api/sleeves/[id]/route.ts`
- Create: `src/app/api/sleeves/[id]/allocate/route.ts`
- Create: `src/app/api/sleeves/[id]/trade/route.ts`
- Create: `src/app/api/strategies/route.ts`

**Step 1: Create src/app/api/sleeves/route.ts**

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/api-auth';
import { getSleeves, createSleeve } from '@/lib/sleeve-manager';

export const GET = withAuth(async () => {
  try {
    const sleeves = await getSleeves();
    return NextResponse.json({ success: true, data: sleeves });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
});

export const POST = withAuth(async (request: NextRequest) => {
  try {
    const body = await request.json();
    if (!body.name || !body.allocatedCapital) {
      return NextResponse.json(
        { success: false, error: 'name and allocatedCapital are required' },
        { status: 400 }
      );
    }
    const sleeve = await createSleeve(body);
    return NextResponse.json({ success: true, data: sleeve }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
});
```

**Step 2: Create src/app/api/sleeves/[id]/route.ts**

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/api-auth';
import { getSleeve, pauseSleeve, resumeSleeve } from '@/lib/sleeve-manager';

export const GET = withAuth(async (
  _request: NextRequest,
  context?: { params: Promise<Record<string, string>> }
) => {
  try {
    const { id } = await context!.params;
    const sleeve = await getSleeve(id);
    if (!sleeve) {
      return NextResponse.json({ success: false, error: 'Sleeve not found' }, { status: 404 });
    }
    return NextResponse.json({ success: true, data: sleeve });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
});

export const PATCH = withAuth(async (
  request: NextRequest,
  context?: { params: Promise<Record<string, string>> }
) => {
  try {
    const { id } = await context!.params;
    const body = await request.json();

    if (body.status === 'paused') {
      const sleeve = await pauseSleeve(id);
      return NextResponse.json({ success: true, data: sleeve });
    }
    if (body.status === 'active') {
      const sleeve = await resumeSleeve(id);
      return NextResponse.json({ success: true, data: sleeve });
    }

    return NextResponse.json({ success: false, error: 'Invalid update' }, { status: 400 });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
});
```

**Step 3: Create src/app/api/sleeves/[id]/allocate/route.ts**

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/api-auth';
import { allocateToSleeve } from '@/lib/sleeve-manager';

export const POST = withAuth(async (
  request: NextRequest,
  context?: { params: Promise<Record<string, string>> }
) => {
  try {
    const { id } = await context!.params;
    const body = await request.json();
    if (typeof body.amount !== 'number') {
      return NextResponse.json({ success: false, error: 'amount is required' }, { status: 400 });
    }
    const sleeve = await allocateToSleeve(id, body.amount);
    return NextResponse.json({ success: true, data: sleeve });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
});
```

**Step 4: Create src/app/api/sleeves/[id]/trade/route.ts**

This is the key route — places orders through a sleeve.

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/api-auth';
import { getSleeve, validateSleeveOrder, recordSleeveOrder } from '@/lib/sleeve-manager';
import { submitStockOrder } from '@/lib/stocks';
import { submitOptionsOrder } from '@/lib/options';
import { submitCryptoOrder } from '@/lib/crypto';
import { getStockQuote } from '@/lib/stocks';
import { getCryptoQuote } from '@/lib/crypto';

export const POST = withAuth(async (
  request: NextRequest,
  context?: { params: Promise<Record<string, string>> }
) => {
  try {
    const { id } = await context!.params;
    const body = await request.json();
    const { asset_class, ...orderParams } = body;

    // 1. Get sleeve
    const sleeve = await getSleeve(id);
    if (!sleeve) {
      return NextResponse.json({ success: false, error: 'Sleeve not found' }, { status: 404 });
    }

    // 2. Estimate price for validation
    let estimatedPrice = orderParams.limit_price || 0;
    if (!estimatedPrice && orderParams.side === 'buy') {
      if (asset_class === 'crypto') {
        const quote = await getCryptoQuote(orderParams.symbol);
        estimatedPrice = quote.ask || quote.bid;
      } else if (asset_class !== 'option') {
        const quote = await getStockQuote(orderParams.symbol);
        estimatedPrice = quote.ask || quote.last;
      }
    }

    // 3. Validate against sleeve cash
    const validation = validateSleeveOrder(
      { cashRemaining: sleeve.cashRemaining, status: sleeve.status },
      { qty: orderParams.qty, estimatedPrice, side: orderParams.side }
    );
    if (!validation.valid) {
      return NextResponse.json({ success: false, error: validation.error }, { status: 400 });
    }

    // 4. Submit to Alpaca
    let alpacaOrder: Record<string, unknown>;
    const assetClass = asset_class || 'us_equity';

    if (assetClass === 'option') {
      alpacaOrder = await submitOptionsOrder(orderParams);
    } else if (assetClass === 'crypto') {
      alpacaOrder = await submitCryptoOrder(orderParams);
    } else {
      alpacaOrder = await submitStockOrder(orderParams) as unknown as Record<string, unknown>;
    }

    // 5. Record in sleeve ledger
    const sleeveOrder = await recordSleeveOrder({
      sleeveId: id,
      alpacaOrderId: alpacaOrder.id as string,
      symbol: orderParams.symbol,
      assetClass,
      side: orderParams.side,
      qty: orderParams.qty,
      type: orderParams.type,
      timeInForce: orderParams.time_in_force,
      limitPrice: orderParams.limit_price,
      stopPrice: orderParams.stop_price,
      estimatedCost: validation.estimatedCost,
    });

    return NextResponse.json({
      success: true,
      data: { sleeveOrder, alpacaOrder },
    }, { status: 201 });

  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
});
```

**Step 5: Create src/app/api/strategies/route.ts**

```typescript
import { NextRequest, NextResponse } from 'next/server';
import { withAuth } from '@/lib/api-auth';
import { getStrategies, createStrategy } from '@/lib/sleeve-manager';

export const GET = withAuth(async () => {
  try {
    const strategies = await getStrategies();
    return NextResponse.json({ success: true, data: strategies });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
});

export const POST = withAuth(async (request: NextRequest) => {
  try {
    const body = await request.json();
    if (!body.name) {
      return NextResponse.json({ success: false, error: 'name is required' }, { status: 400 });
    }
    const strategy = await createStrategy(body);
    return NextResponse.json({ success: true, data: strategy }, { status: 201 });
  } catch (error) {
    return NextResponse.json(
      { success: false, error: error instanceof Error ? error.message : 'Unknown error' },
      { status: 500 }
    );
  }
});
```

**Step 6: Commit**

```bash
git add src/app/api/sleeves/ src/app/api/strategies/
git commit -m "feat: add sleeve and strategy API routes"
```

---

## Task 13: API Routes — Stock, Options, Crypto (direct, no sleeve)

Same as original plan Tasks 10-12. These routes are for direct trading without going through a sleeve (useful for quick trades or testing).

**Files:**
- `src/app/api/stocks/trade/route.ts`
- `src/app/api/stocks/quote/[symbol]/route.ts`
- `src/app/api/options/trade/route.ts`
- `src/app/api/options/chain/[symbol]/route.ts`
- `src/app/api/options/exercise/route.ts`
- `src/app/api/crypto/trade/route.ts`
- `src/app/api/crypto/quote/[symbol]/route.ts`

**Commit:** `git commit -m "feat: add direct stock, options, and crypto trading routes"`

---

## Task 14: Dashboard — Layout, Theme, and Global CSS

**Files:**
- Create: `src/app/globals.css`
- Create: `src/app/layout.tsx`
- Create: `src/app/page.tsx`

**Step 1: Create src/app/globals.css**

```css
@import "tailwindcss";

:root {
  --bg-primary: #0a0e17;
  --bg-secondary: #111827;
  --bg-card: #1a1f2e;
  --bg-hover: #242b3d;
  --border: #2d3548;
  --text-primary: #e2e8f0;
  --text-secondary: #94a3b8;
  --text-muted: #64748b;
  --green: #22c55e;
  --red: #ef4444;
  --blue: #3b82f6;
  --yellow: #eab308;
  --cyan: #06b6d4;
}

body {
  background: var(--bg-primary);
  color: var(--text-primary);
  font-family: 'JetBrains Mono', 'Fira Code', 'SF Mono', 'Cascadia Code', monospace;
  font-size: 13px;
  line-height: 1.5;
}

/* Terminal-style scrollbar */
::-webkit-scrollbar { width: 6px; height: 6px; }
::-webkit-scrollbar-track { background: var(--bg-primary); }
::-webkit-scrollbar-thumb { background: var(--border); border-radius: 3px; }
::-webkit-scrollbar-thumb:hover { background: var(--text-muted); }

/* Data table styling */
table { width: 100%; border-collapse: collapse; }
th { text-align: left; color: var(--text-muted); font-weight: 500; text-transform: uppercase; font-size: 11px; letter-spacing: 0.05em; padding: 8px 12px; border-bottom: 1px solid var(--border); }
td { padding: 8px 12px; border-bottom: 1px solid var(--border); }
tr:hover td { background: var(--bg-hover); }

/* Positive/negative colors */
.pnl-positive { color: var(--green); }
.pnl-negative { color: var(--red); }
```

**Step 2: Create src/app/layout.tsx**

```tsx
import './globals.css';

export const metadata = {
  title: 'Alpaca Trading Terminal',
  description: 'Paper trading terminal for stocks, options, and crypto',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen">
        <nav className="flex items-center justify-between px-4 py-2 border-b" style={{ borderColor: 'var(--border)', background: 'var(--bg-secondary)' }}>
          <div className="flex items-center gap-4">
            <span className="text-sm font-bold" style={{ color: 'var(--cyan)' }}>ALPACA TERMINAL</span>
            <a href="/" className="text-xs hover:underline" style={{ color: 'var(--text-secondary)' }}>Dashboard</a>
            <a href="/sleeves" className="text-xs hover:underline" style={{ color: 'var(--text-secondary)' }}>Sleeves</a>
            <a href="/trade" className="text-xs hover:underline" style={{ color: 'var(--text-secondary)' }}>Trade</a>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs px-2 py-0.5 rounded" style={{ background: 'var(--green)', color: '#000', fontWeight: 600 }}>PAPER</span>
          </div>
        </nav>
        <main className="p-4">{children}</main>
      </body>
    </html>
  );
}
```

**Step 3: Create src/app/page.tsx — Dashboard home**

```tsx
'use client';

import { useEffect, useState } from 'react';

interface AccountData {
  equity: string;
  cash: string;
  buying_power: string;
  portfolio_value: string;
  daytrade_count: number;
}

interface Position {
  symbol: string;
  qty: string;
  avg_entry_price: string;
  current_price: string;
  unrealized_pl: string;
  unrealized_plpc: string;
  asset_class: string;
  side: string;
}

interface SleeveData {
  id: string;
  name: string;
  allocatedCapital: number;
  cashRemaining: number;
  realizedPnl: number;
  status: string;
  strategy?: { name: string } | null;
  positions: { symbol: string; qty: number; unrealizedPnl: number | null }[];
}

export default function Dashboard() {
  const [account, setAccount] = useState<AccountData | null>(null);
  const [positions, setPositions] = useState<Position[]>([]);
  const [sleeves, setSleeves] = useState<SleeveData[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch('/api/account').then(r => r.json()),
      fetch('/api/positions').then(r => r.json()),
      fetch('/api/sleeves').then(r => r.json()),
    ]).then(([acct, pos, slv]) => {
      if (acct.success) setAccount(acct.data);
      if (pos.success) setPositions(pos.data);
      if (slv.success) setSleeves(slv.data);
    }).catch(e => setError(e.message));
  }, []);

  const fmtUsd = (v: string | number) => {
    const n = typeof v === 'string' ? parseFloat(v) : v;
    return n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
  };

  const pnlClass = (v: string | number) => {
    const n = typeof v === 'string' ? parseFloat(v) : v;
    return n >= 0 ? 'pnl-positive' : 'pnl-negative';
  };

  if (error) return <div style={{ color: 'var(--red)' }}>Error: {error}</div>;

  return (
    <div className="grid gap-4">
      {/* Account Overview */}
      <div className="grid grid-cols-4 gap-3">
        {[
          { label: 'EQUITY', value: account?.equity },
          { label: 'CASH', value: account?.cash },
          { label: 'BUYING POWER', value: account?.buying_power },
          { label: 'PORTFOLIO', value: account?.portfolio_value },
        ].map(({ label, value }) => (
          <div key={label} className="p-3 rounded" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
            <div className="text-xs mb-1" style={{ color: 'var(--text-muted)' }}>{label}</div>
            <div className="text-lg font-bold">{value ? fmtUsd(value) : '—'}</div>
          </div>
        ))}
      </div>

      {/* Sleeves Overview */}
      <div className="rounded" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
        <div className="px-4 py-2 border-b" style={{ borderColor: 'var(--border)' }}>
          <span className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>STRATEGY SLEEVES</span>
        </div>
        {sleeves.length === 0 ? (
          <div className="p-4 text-center" style={{ color: 'var(--text-muted)' }}>
            No sleeves yet. Create one via POST /api/sleeves
          </div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Name</th>
                <th>Strategy</th>
                <th>Allocated</th>
                <th>Cash</th>
                <th>Realized P&L</th>
                <th>Positions</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {sleeves.map(s => (
                <tr key={s.id}>
                  <td><a href={`/sleeves/${s.id}`} className="hover:underline" style={{ color: 'var(--cyan)' }}>{s.name}</a></td>
                  <td style={{ color: 'var(--text-secondary)' }}>{s.strategy?.name || '—'}</td>
                  <td>{fmtUsd(s.allocatedCapital)}</td>
                  <td>{fmtUsd(s.cashRemaining)}</td>
                  <td className={pnlClass(s.realizedPnl)}>{fmtUsd(s.realizedPnl)}</td>
                  <td>{s.positions.length}</td>
                  <td>
                    <span className="text-xs px-1.5 py-0.5 rounded" style={{
                      background: s.status === 'active' ? 'var(--green)' : 'var(--yellow)',
                      color: '#000', fontWeight: 600,
                    }}>{s.status.toUpperCase()}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Alpaca Positions */}
      <div className="rounded" style={{ background: 'var(--bg-card)', border: '1px solid var(--border)' }}>
        <div className="px-4 py-2 border-b" style={{ borderColor: 'var(--border)' }}>
          <span className="text-xs font-bold" style={{ color: 'var(--text-muted)' }}>ALPACA POSITIONS</span>
        </div>
        {positions.length === 0 ? (
          <div className="p-4 text-center" style={{ color: 'var(--text-muted)' }}>No open positions</div>
        ) : (
          <table>
            <thead>
              <tr>
                <th>Symbol</th>
                <th>Side</th>
                <th>Qty</th>
                <th>Entry</th>
                <th>Current</th>
                <th>P&L</th>
                <th>P&L %</th>
                <th>Class</th>
              </tr>
            </thead>
            <tbody>
              {positions.map(p => (
                <tr key={p.symbol}>
                  <td style={{ color: 'var(--cyan)', fontWeight: 600 }}>{p.symbol}</td>
                  <td>{p.side}</td>
                  <td>{p.qty}</td>
                  <td>{fmtUsd(p.avg_entry_price)}</td>
                  <td>{fmtUsd(p.current_price)}</td>
                  <td className={pnlClass(p.unrealized_pl)}>{fmtUsd(p.unrealized_pl)}</td>
                  <td className={pnlClass(p.unrealized_plpc)}>{(parseFloat(p.unrealized_plpc) * 100).toFixed(2)}%</td>
                  <td style={{ color: 'var(--text-muted)' }}>{p.asset_class}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
```

**Step 4: Commit**

```bash
git add src/app/globals.css src/app/layout.tsx src/app/page.tsx
git commit -m "feat: add dark terminal dashboard with account, sleeves, and positions"
```

---

## Task 15: Dashboard — Sleeve Detail Page

**Files:**
- Create: `src/app/sleeves/[id]/page.tsx`
- Create: `src/app/sleeves/page.tsx`

**Step 1: Create src/app/sleeves/page.tsx — Sleeves list with create form**

A page that lists all sleeves and has a form to create new ones.

**Step 2: Create src/app/sleeves/[id]/page.tsx — Single sleeve view**

Shows the sleeve's:
- Allocated capital, cash remaining, realized P&L
- Open positions table
- Order history table
- Transaction ledger
- Allocate/deallocate form
- Pause/resume button

**Step 3: Commit**

```bash
git add src/app/sleeves/
git commit -m "feat: add sleeve detail and list pages"
```

---

## Task 16: Dashboard — Trade Page

**Files:**
- Create: `src/app/trade/page.tsx`

A page with:
- Instrument type selector (Stock / Option / Crypto)
- Sleeve selector dropdown (or "Direct" for no sleeve)
- Order form (symbol, qty, side, type, TIF, prices)
- Live quote preview before submitting
- Recent orders table

**Commit:** `git commit -m "feat: add trade page with sleeve-aware order form"`

---

## Task 17: Build Verification and Final Test Run

**Step 1: Run all tests**

Run: `npx jest --no-cache`
Expected: All tests pass (~47 tests)

**Step 2: Build the project**

Run: `npm run build`
Expected: Build succeeds

**Step 3: Verify dev server**

Run: `npm run dev`
Verify: Dashboard loads at http://localhost:3000, API routes respond

**Step 4: Final commit**

```bash
git add -A
git commit -m "chore: verify build and tests pass"
```

---

## Summary

| Task | What it builds | Tests |
|------|---------------|-------|
| 1 | Project scaffolding (Next.js + Prisma + Tailwind) | — |
| 2 | Logger + Circuit breaker | 5 |
| 3 | Env config + Alpaca client | 6 |
| 4 | Database schema (Prisma + SQLite) | — |
| 5 | API auth middleware | 4 |
| 6 | Stock trading module | 8 |
| 7 | Options trading module | 8 |
| 8 | Crypto trading module | 10 |
| 9 | Account module | 6 |
| 10 | **Sleeve manager (capital isolation)** | 9 |
| 11 | API routes: account, positions, orders, clock | — |
| 12 | **API routes: sleeves, strategies, sleeve trading** | — |
| 13 | API routes: direct stock/options/crypto trading | — |
| 14 | **Dashboard: layout, theme, home page** | — |
| 15 | **Dashboard: sleeve detail + list pages** | — |
| 16 | **Dashboard: trade page** | — |
| 17 | Build verification | — |

**Total: 17 tasks, ~56 tests, ~30 files**

### API Endpoint Summary

**Account:**
- `GET /api/account` — Account info
- `GET /api/positions` — All Alpaca positions
- `GET /api/orders` — Order history
- `DELETE /api/orders` — Cancel all
- `GET /api/market/clock` — Market status

**Sleeves (the new system):**
- `GET /api/sleeves` — List all sleeves
- `POST /api/sleeves` — Create sleeve `{ name, allocatedCapital, strategyId? }`
- `GET /api/sleeves/:id` — Sleeve detail with positions/orders/transactions
- `PATCH /api/sleeves/:id` — Pause/resume `{ status: "paused" | "active" }`
- `POST /api/sleeves/:id/allocate` — Add/remove capital `{ amount: 5000 }` or `{ amount: -2000 }`
- `POST /api/sleeves/:id/trade` — Place order through sleeve `{ asset_class, symbol, qty, side, type, time_in_force }`

**Strategies:**
- `GET /api/strategies` — List strategies
- `POST /api/strategies` — Create `{ name, description?, config? }`

**Direct Trading (no sleeve):**
- `POST /api/stocks/trade` — Buy/sell stocks
- `GET /api/stocks/quote/:symbol` — Stock quotes
- `POST /api/options/trade` — Buy/sell options
- `GET /api/options/chain/:symbol` — Options chain
- `POST /api/options/exercise` — Exercise option
- `POST /api/crypto/trade` — Buy/sell crypto
- `GET /api/crypto/quote/:symbol` — Crypto quotes

**Dashboard Pages:**
- `/` — Account overview, sleeves summary, positions
- `/sleeves` — Sleeve list + create form
- `/sleeves/:id` — Sleeve detail (positions, orders, transactions, allocate)
- `/trade` — Place orders (sleeve-aware)
