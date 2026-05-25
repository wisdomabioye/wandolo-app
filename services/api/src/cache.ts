// Thin Redis cache helper. Per `03-ARCHITECTURE.md §8`. Used by F-02/03/05
// list+detail+daily endpoints; reusable for any read-mostly endpoint.
//
// Returns `null` on any failure (Redis down, JSON parse error, key missing)
// so callers can fall through to the DB without try/catch boilerplate.
//
// `setCacheLogger` lets the API hook these failures into the Fastify logger
// (or any other sink) at boot — by default failures are silent so unit
// tests don't have to wire a logger.

import { redis } from './db/client.js';

export type CacheLogger = (op: 'get' | 'set' | 'delete', key: string, err: unknown) => void;

let logFailure: CacheLogger = () => {
  // intentionally silent — callers opt in via setCacheLogger()
};

/** Wire a logger that receives every cache failure. Returns the prior logger. */
export function setCacheLogger(logger: CacheLogger): CacheLogger {
  const prev = logFailure;
  logFailure = logger;
  return prev;
}

/** Get a JSON-parsed value, or null on miss/parse/connection failure. */
export async function cacheGet<T>(key: string): Promise<T | null> {
  if (!process.env.REDIS_URL) return null;
  try {
    const raw = await redis().get(key);
    if (!raw) return null;
    return JSON.parse(raw) as T;
  } catch (err) {
    logFailure('get', key, err);
    return null;
  }
}

/** Set a JSON-serialized value with TTL (seconds). No-op on Redis failure. */
export async function cacheSet<T>(
  key: string,
  value: T,
  ttlSeconds: number,
): Promise<void> {
  if (!process.env.REDIS_URL) return;
  try {
    await redis().set(key, JSON.stringify(value), 'EX', ttlSeconds);
  } catch (err) {
    // Cache write failure is non-fatal — next request will retry the DB.
    logFailure('set', key, err);
  }
}

/** Drop a specific key. Used by mutation paths to invalidate. */
export async function cacheDelete(key: string): Promise<void> {
  if (!process.env.REDIS_URL) return;
  try {
    await redis().del(key);
  } catch (err) {
    logFailure('delete', key, err);
  }
}

/** TTL constants — single source for cache lifetimes. */
export const CACHE_TTL = {
  /** F-02 list: catalog changes are rare. */
  countriesList: 24 * 60 * 60, // 24h
  /** F-03 detail: same content, includes user overlay (per-user key suffix). */
  countryDetail: 12 * 60 * 60, // 12h
  /** F-05 daily: 48h per spec — the cache key includes the date, so a UTC
   *  midnight rollover naturally redirects to a fresh `daily:<new-date>` key. */
  daily: 48 * 60 * 60, // 48h
  /** I-05 progress stats per user. Invalidated by explore + challenge mutations. */
  progressStats: 60, // 60s
  /** I-07 achievements list per user. Invalidated on every unlock-affecting mutation. */
  achievementsList: 5 * 60, // 5min
} as const;
