// React Query client + MMKV persister tests.

import { beforeEach, describe, expect, it, vi } from 'vitest';

const storage = new Map<string, string>();
vi.mock('../storage/mmkv', () => ({
  mmkv: () => ({
    getString: (k: string) => storage.get(k),
    set: (k: string, v: string) => {
      storage.set(k, v);
    },
    remove: (k: string) => {
      storage.delete(k);
    },
  }),
}));

import {
  QUERY_GC_TIME_MS,
  QUERY_STALE_TIME_MS,
  createMmkvPersister,
  createNoopPersister,
  createQueryClient,
} from './client';
import { MMKV_KEYS } from '../storage/keys';

beforeEach(() => {
  storage.clear();
});

describe('createQueryClient', () => {
  it('uses the spec staleTime (60s)', () => {
    expect(QUERY_STALE_TIME_MS).toBe(60_000);
  });

  it('uses the spec gcTime (30min)', () => {
    expect(QUERY_GC_TIME_MS).toBe(30 * 60_000);
  });

  it('applies the defaults to queries', () => {
    const client = createQueryClient();
    const defaults = client.getDefaultOptions();
    expect(defaults.queries?.staleTime).toBe(QUERY_STALE_TIME_MS);
    expect(defaults.queries?.gcTime).toBe(QUERY_GC_TIME_MS);
    expect(defaults.queries?.retry).toBe(2);
    expect(defaults.queries?.refetchOnWindowFocus).toBe(false);
  });
});

describe('createMmkvPersister', () => {
  it('writes the cache key to MMKV after the throttle flushes', async () => {
    vi.useFakeTimers();
    try {
      const persister = createMmkvPersister(50);
      await persister.persistClient({
        buster: 'v1',
        timestamp: 1,
        clientState: { mutations: [], queries: [] },
      });
      // Write is throttled — not present until the timer fires.
      expect(storage.has(MMKV_KEYS.queryCache)).toBe(false);
      vi.advanceTimersByTime(60);
      expect(storage.has(MMKV_KEYS.queryCache)).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('round-trips through restoreClient', async () => {
    vi.useFakeTimers();
    try {
      const persister = createMmkvPersister(50);
      const state = {
        buster: 'v1',
        timestamp: 1,
        clientState: { mutations: [], queries: [] },
      };
      await persister.persistClient(state);
      vi.advanceTimersByTime(60);
      const restored = await persister.restoreClient();
      expect(restored).toEqual(state);
    } finally {
      vi.useRealTimers();
    }
  });

  it('removeClient deletes the cache key (synchronous)', async () => {
    vi.useFakeTimers();
    try {
      const persister = createMmkvPersister(50);
      await persister.persistClient({
        buster: 'v1',
        timestamp: 1,
        clientState: { mutations: [], queries: [] },
      });
      vi.advanceTimersByTime(60);
      expect(storage.has(MMKV_KEYS.queryCache)).toBe(true);
      await persister.removeClient();
      expect(storage.has(MMKV_KEYS.queryCache)).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('production default uses 1s throttling (no immediate write)', async () => {
    vi.useFakeTimers();
    try {
      const persister = createMmkvPersister(); // default throttle = 1s
      await persister.persistClient({
        buster: 'v1',
        timestamp: 1,
        clientState: { mutations: [], queries: [] },
      });
      vi.advanceTimersByTime(500); // half the default throttle
      expect(storage.has(MMKV_KEYS.queryCache)).toBe(false);
      vi.advanceTimersByTime(600); // total > 1s, throttle fires
      expect(storage.has(MMKV_KEYS.queryCache)).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});

describe('createNoopPersister', () => {
  it('persists/removes nothing and restores undefined (dev reloads start fresh)', async () => {
    const persister = createNoopPersister();
    await persister.persistClient({
      buster: 'v1',
      timestamp: 1,
      clientState: { mutations: [], queries: [] },
    });
    expect(storage.size).toBe(0); // never touched MMKV
    expect(await persister.restoreClient()).toBeUndefined();
    await expect(persister.removeClient()).resolves.toBeUndefined();
  });
});
