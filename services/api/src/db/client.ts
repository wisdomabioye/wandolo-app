// Drizzle ORM + ioredis singletons.
//
// `DATABASE_URL` and `REDIS_URL` are read from `process.env` at module load
// and captured into closures. With env unset:
//   - `sql()` / `db()` / `redis()` THROW with a helpful "set <VAR> in
//     services/api/.env" message — caller must short-circuit before invoking.
//   - `pingDb()` / `pingRedis()` short-circuit and return `'skipped'` without
//     attempting connection (so `/health` stays green at boot).
// Schema work (B-02..B-07) and `db:generate` never call these — they only
// read schema TS — so env-unset is fine for the dev/CI path.
// `db:migrate` and `db:studio` need a live URL.

import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import Redis from 'ioredis';
import * as schema from './schema/index.js';

const DATABASE_URL = process.env.DATABASE_URL;
const REDIS_URL = process.env.REDIS_URL;

// Lazy connections — held in module scope so they survive HMR in dev.
let _sql: ReturnType<typeof postgres> | null = null;
let _db: ReturnType<typeof drizzle<typeof schema>> | null = null;
let _redis: Redis | null = null;

export const sql = (): ReturnType<typeof postgres> => {
  if (_sql) return _sql;
  if (!DATABASE_URL) {
    throw new Error('DATABASE_URL is not set. Set it in services/api/.env');
  }
  _sql = postgres(DATABASE_URL, {
    // Conservative pool — most hot endpoints are read-heavy with Redis cache.
    max: 10,
    // Fail fast in dev rather than hanging the request.
    connect_timeout: 10,
    idle_timeout: 20,
  });
  return _sql;
};

export const db = (): ReturnType<typeof drizzle<typeof schema>> => {
  if (_db) return _db;
  _db = drizzle(sql(), { schema });
  return _db;
};

export const redis = (): Redis => {
  if (_redis) return _redis;
  if (!REDIS_URL) {
    throw new Error('REDIS_URL is not set. Set it in services/api/.env');
  }
  _redis = new Redis(REDIS_URL, {
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    lazyConnect: false,
  });
  return _redis;
};

// Probes used by /health (returns 'ok' | 'fail' | 'skipped').
// `onError` lets callers surface why a ping failed (e.g. via the Fastify
// logger). Without it the failure mode is opaque.
export async function pingDb(
  onError?: (err: unknown) => void,
): Promise<'ok' | 'fail' | 'skipped'> {
  if (!DATABASE_URL) return 'skipped';
  try {
    await sql()`select 1`;
    return 'ok';
  } catch (err) {
    onError?.(err);
    return 'fail';
  }
}

export async function pingRedis(
  onError?: (err: unknown) => void,
): Promise<'ok' | 'fail' | 'skipped'> {
  if (!REDIS_URL) return 'skipped';
  try {
    await redis().ping();
    return 'ok';
  } catch (err) {
    onError?.(err);
    return 'fail';
  }
}

// Closes the live connections and clears the singletons so a subsequent
// `sql()` / `redis()` call can re-create them. Important for tests that
// boot+teardown the server, and for graceful shutdown idempotency.
export async function closeConnections(): Promise<void> {
  const sqlInstance = _sql;
  const redisInstance = _redis;
  _sql = null;
  _db = null;
  _redis = null;
  if (sqlInstance) await sqlInstance.end({ timeout: 5 });
  if (redisInstance) await redisInstance.quit();
}
