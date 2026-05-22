import { describe, it, expect, beforeEach, vi } from 'vitest';

// `db/client.ts` captures DATABASE_URL / REDIS_URL at module load. Each test
// stubs env BEFORE dynamic-importing the module so the captured constants
// reflect what the test cares about.
//
// `vi.resetModules()` between tests means each suite gets a fresh module
// graph — no leakage of `_sql / _db / _redis` singletons.

beforeEach(() => {
  vi.resetModules();
  vi.unstubAllEnvs();
});

describe('client.ts — no env set', () => {
  beforeEach(() => {
    vi.stubEnv('DATABASE_URL', '');
    vi.stubEnv('REDIS_URL', '');
  });

  it('pingDb returns "skipped"', async () => {
    const mod = await import('./client');
    await expect(mod.pingDb()).resolves.toBe('skipped');
  });

  it('pingRedis returns "skipped"', async () => {
    const mod = await import('./client');
    await expect(mod.pingRedis()).resolves.toBe('skipped');
  });

  it('sql() throws a helpful error mentioning DATABASE_URL', async () => {
    const mod = await import('./client');
    expect(() => mod.sql()).toThrow(/DATABASE_URL/);
  });

  it('db() throws (because sql() throws) when DATABASE_URL is unset', async () => {
    const mod = await import('./client');
    expect(() => mod.db()).toThrow(/DATABASE_URL/);
  });

  it('redis() throws a helpful error mentioning REDIS_URL', async () => {
    const mod = await import('./client');
    expect(() => mod.redis()).toThrow(/REDIS_URL/);
  });

  it('closeConnections is a no-op when nothing was opened', async () => {
    const mod = await import('./client');
    await expect(mod.closeConnections()).resolves.toBeUndefined();
  });
});

describe('client.ts — DATABASE_URL set, but unreachable', () => {
  beforeEach(() => {
    // Reserved-for-docs TLD per RFC 6761; routes nowhere, so the socket
    // connect fails fast.
    vi.stubEnv('DATABASE_URL', 'postgres://user:pass@db.invalid.test:5432/x');
    vi.stubEnv('REDIS_URL', '');
  });

  it('pingDb returns "fail" and forwards the error to onError', async () => {
    const mod = await import('./client');
    const onError = vi.fn();
    await expect(mod.pingDb(onError)).resolves.toBe('fail');
    expect(onError).toHaveBeenCalledOnce();
    expect(onError.mock.calls[0]![0]).toBeDefined();
    // closeConnections must drain even after a failed connection attempt.
    await mod.closeConnections();
  }, 15000);

  it('pingDb without onError still returns "fail" (callback is optional)', async () => {
    const mod = await import('./client');
    await expect(mod.pingDb()).resolves.toBe('fail');
    await mod.closeConnections();
  }, 15000);

  it('sql() returns a singleton on repeat calls', async () => {
    const mod = await import('./client');
    const a = mod.sql();
    const b = mod.sql();
    expect(a).toBe(b);
    await mod.closeConnections();
  });

  it('closeConnections clears the singleton — second sql() builds a new one', async () => {
    const mod = await import('./client');
    const first = mod.sql();
    await mod.closeConnections();
    const second = mod.sql();
    expect(second).not.toBe(first);
    await mod.closeConnections();
  });
});

describe('client.ts — REDIS_URL set, but unreachable', () => {
  beforeEach(() => {
    vi.stubEnv('DATABASE_URL', '');
    vi.stubEnv('REDIS_URL', 'redis://localhost:1'); // port 1 = no listener
  });

  it('pingRedis returns "fail" and forwards the error', async () => {
    const mod = await import('./client');
    const onError = vi.fn();
    await expect(mod.pingRedis(onError)).resolves.toBe('fail');
    expect(onError).toHaveBeenCalledOnce();
    await mod.closeConnections();
  }, 15000);

  it('redis() returns a singleton on repeat calls', async () => {
    const mod = await import('./client');
    const a = mod.redis();
    const b = mod.redis();
    expect(a).toBe(b);
    await mod.closeConnections();
  });

  it('closeConnections clears the redis singleton', async () => {
    const mod = await import('./client');
    const first = mod.redis();
    await mod.closeConnections();
    const second = mod.redis();
    expect(second).not.toBe(first);
    await mod.closeConnections();
  });
});
