import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// In-memory fake Redis: SCAN matches by glob, DEL removes + counts.
const store = new Map<string, string>();
const fake = {
  scan: vi.fn(async (_cursor: string, _match: string, pattern: string) => {
    const rx = new RegExp(`^${pattern.replace('*', '.*')}$`);
    return ['0', [...store.keys()].filter((k) => rx.test(k))] as [string, string[]];
  }),
  del: vi.fn(async (...keys: string[]) => {
    let n = 0;
    for (const k of keys) if (store.delete(k)) n += 1;
    return n;
  }),
};
vi.mock('./db/client.js', () => ({ redis: () => fake }));

import { cacheDeleteByPrefix, flushContentCaches } from './cache.js';

beforeEach(() => {
  store.clear();
  vi.clearAllMocks();
});
afterEach(() => vi.unstubAllEnvs());

describe('cacheDeleteByPrefix', () => {
  it('no-ops (returns 0, never scans) without REDIS_URL', async () => {
    vi.stubEnv('REDIS_URL', '');
    expect(await cacheDeleteByPrefix('v1:countries:')).toBe(0);
    expect(fake.scan).not.toHaveBeenCalled();
  });

  it('SCANs + deletes every key under the prefix, leaving others', async () => {
    vi.stubEnv('REDIS_URL', 'redis://test');
    store.set('v1:countries:detail:ke:none', 'x');
    store.set('v1:countries:list::::1:20', 'x');
    store.set('v1:daily:2026-06-02', 'keep');
    expect(await cacheDeleteByPrefix('v1:countries:')).toBe(2);
    expect(store.has('v1:countries:detail:ke:none')).toBe(false);
    expect(store.has('v1:daily:2026-06-02')).toBe(true); // different namespace untouched
  });
});

describe('flushContentCaches', () => {
  it('flushes the prefix for each seeded content table, skipping unknown/dup tables', async () => {
    vi.stubEnv('REDIS_URL', 'redis://test');
    store.set('v1:countries:detail:ke:none', 'x');
    store.set('v1:paths:list:u1', 'x');
    store.set('v1:achievements:u1', 'keep'); // not flushed by a re-seed (mutation-invalidated)
    const flushed = await flushContentCaches(['countries', 'learning_paths', 'achievements', 'countries']);
    expect(flushed.sort()).toEqual(['v1:countries:', 'v1:paths:']);
    expect(store.has('v1:countries:detail:ke:none')).toBe(false);
    expect(store.has('v1:paths:list:u1')).toBe(false);
    expect(store.has('v1:achievements:u1')).toBe(true);
  });

  it('no-ops (returns []) without REDIS_URL', async () => {
    vi.stubEnv('REDIS_URL', '');
    expect(await flushContentCaches(['countries'])).toEqual([]);
    expect(fake.scan).not.toHaveBeenCalled();
  });
});
