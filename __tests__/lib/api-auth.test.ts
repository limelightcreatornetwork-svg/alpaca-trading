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
