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
