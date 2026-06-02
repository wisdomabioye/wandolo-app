// React Query client + MMKV-backed persister. Per D-01 spec.
//
// staleTime = 60s — most reads are catalog content that changes slowly.
// gcTime    = 30min — keep data in cache for 30 min after the last subscriber.
//                     This is the spec's value; longer than React Query's
//                     5min default to absorb tab-switching without refetches.
//
// Persistence: every cached query persists to MMKV (encrypted). On cold
// start, the persister hydrates the cache, then React Query revalidates
// any stale entries.

import { QueryClient } from '@tanstack/react-query';
import { createSyncStoragePersister } from '@tanstack/query-sync-storage-persister';
import type { Persister } from '@tanstack/react-query-persist-client';
import { mmkv } from '../storage/mmkv';
import { MMKV_KEYS } from '../storage/keys';

export const QUERY_STALE_TIME_MS = 60_000;
export const QUERY_GC_TIME_MS = 30 * 60_000;

export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: QUERY_STALE_TIME_MS,
        gcTime: QUERY_GC_TIME_MS,
        retry: 2,
        refetchOnWindowFocus: false,
      },
    },
  });
}

/**
 * Build a Persister backed by MMKV. Synchronous storage — no async wait
 * for hydration on app start.
 *
 * `throttleTime` defaults to the library's 1 s default, which absorbs
 * burst writes from rapid query updates. Tests pass `0` to make writes
 * synchronous so assertions don't have to fake timers.
 */
export function createMmkvPersister(throttleTime?: number): Persister {
  return createSyncStoragePersister({
    storage: {
      getItem: (key) => mmkv().getString(key) ?? null,
      setItem: (key, value) => mmkv().set(key, value),
      removeItem: (key) => {
        mmkv().remove(key);
      },
    },
    key: MMKV_KEYS.queryCache,
    throttleTime,
  });
}

/**
 * A Persister that does nothing — used in `__DEV__` so a content re-seed is
 * visible on the next reload instead of being masked by a restored stale cache
 * (which otherwise survives reloads and, within `staleTime`, isn't refetched).
 * Production keeps MMKV persistence for offline + instant cold-start.
 */
export function createNoopPersister(): Persister {
  return {
    persistClient: async () => {},
    restoreClient: async () => undefined,
    removeClient: async () => {},
  };
}
