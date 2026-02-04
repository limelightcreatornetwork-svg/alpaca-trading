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
