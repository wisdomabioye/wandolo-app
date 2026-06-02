// F-15 — Free-tier daily exploration cap.
//
// Per `03-ARCH §9` + `05-FEATURES-V1 §F10`: free users may explore at most
// 5 distinct NEW countries per UTC calendar day. Premium users bypass.
// Re-visits to a country the user already has progress for don't count
// (handled by the caller via `isNewExploration`).
//
// Storage: Redis SET `explored:{userId}:{YYYY-MM-DD}`, 48h TTL. Date key
// rolls over at UTC midnight; old keys expire naturally.
//
// Concurrency: SADD + EXPIRE + SCARD run as a single MULTI/EXEC pipeline
// (atomic per-key). If the SCARD result exceeds the cap and the SADD was
// the one that pushed over, we SREM to roll back so the slot survives for
// tomorrow.
//
// Redis unavailable (`REDIS_URL` unset) → cap is open: returns
// `allowed: true, remaining: null`. Matches `cache.ts` no-op posture so
// dev/test environments without Redis don't break F-04.

import { redis } from '../db/client.js';
import { getEnv } from '../config/env.js';
import { utcDateString } from './dailyPicker.js';

/** Suggested cap value when enabling F-15 (per `03-ARCH §9`). The ACTIVE limit
 *  is `EXPLORE_DAILY_LIMIT`; this is just the recommended number to set. */
export const DAILY_FREE_LIMIT = 5;

/** The configured cap, or 0 when OFF. V1 default is unset → 0 → unlimited. */
function configuredLimit(): number {
  return getEnv().EXPLORE_DAILY_LIMIT ?? 0;
}

/** TTL covers the current UTC day plus a buffer for clock skew. */
const SET_TTL_SECONDS = 48 * 60 * 60;

export interface DailyExploreResult {
  /** Whether the explore should proceed. False only for free, at-cap, new-country. */
  allowed: boolean;
  /** `null` for premium or when Redis is unavailable; otherwise free-tier slots remaining today. */
  remaining: number | null;
}

function exploredKey(userId: string, dateString: string): string {
  return `explored:${userId}:${dateString}`;
}

function clampRemaining(used: number, limit: number): number {
  return Math.max(0, limit - used);
}

/**
 * Atomic check-and-charge against the daily explore cap.
 *
 * - Cap disabled (`EXPLORE_DAILY_LIMIT` unset/0) → `{ allowed: true, remaining: null }`.
 *   This is the V1 default — the app launches free with no cap, in EVERY
 *   environment (not just where Redis happens to be absent).
 * - Premium users → `{ allowed: true, remaining: null }` (unlimited).
 * - Redis unavailable → `{ allowed: true, remaining: null }`.
 * - Free re-visit → no SADD; reports current `remaining` via SCARD.
 * - Free new explore under cap → SADD + reports `remaining` after charge.
 * - Free new explore over cap → SREM rollback, `{ allowed: false, remaining: 0 }`.
 */
export async function checkAndConsumeDailyExploration(args: {
  userId: string;
  countryId: string;
  isNewExploration: boolean;
  isPremium: boolean;
  now?: Date;
}): Promise<DailyExploreResult> {
  const limit = configuredLimit();
  if (limit <= 0) return { allowed: true, remaining: null }; // cap OFF (V1 default)
  if (args.isPremium) return { allowed: true, remaining: null };
  if (!process.env.REDIS_URL) return { allowed: true, remaining: null };

  const dateString = utcDateString(args.now ?? new Date());
  const key = exploredKey(args.userId, dateString);
  const client = redis();

  // Re-visits: only inspect, never charge.
  if (!args.isNewExploration) {
    const used = await client.scard(key);
    return { allowed: true, remaining: clampRemaining(used, limit) };
  }

  // New exploration: SADD + EXPIRE + SCARD atomically.
  const execResult = await client
    .multi()
    .sadd(key, args.countryId)
    .expire(key, SET_TTL_SECONDS)
    .scard(key)
    .exec();

  if (!execResult) {
    // Pipeline aborted (extremely rare — connection loss). Soft-pass so
    // infrastructure flakiness doesn't block the user; cap may be off by 1.
    return { allowed: true, remaining: null };
  }

  const [saddRes, , scardRes] = execResult;
  const addedCount = readIntReply(saddRes);
  const totalCount = readIntReply(scardRes);
  const wasJustAdded = addedCount === 1;

  if (totalCount <= limit) {
    return { allowed: true, remaining: clampRemaining(totalCount, limit) };
  }

  // Over cap. Roll back only our SADD; leave any existing members alone.
  if (wasJustAdded) {
    await client.srem(key, args.countryId);
  }
  return { allowed: false, remaining: 0 };
}

/** ioredis MULTI() results: `[Error | null, Reply][]`. Numeric replies arrive typed. */
function readIntReply(entry: [Error | null, unknown] | undefined): number {
  if (!entry) return 0;
  const [err, reply] = entry;
  if (err) return 0;
  if (typeof reply === 'number') return reply;
  if (typeof reply === 'string') {
    const n = Number.parseInt(reply, 10);
    return Number.isFinite(n) ? n : 0;
  }
  return 0;
}
