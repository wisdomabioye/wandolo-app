// J-01 — Leaderboard service (Redis sorted sets).
//
// Two boards: `leaderboard:global` and `leaderboard:weekly:{ISO-year-week}`.
// Members are user IDs; scores are `users.xpTotal`.
//
// Writes are fire-and-forget per call site (best-effort): if Redis is down
// the boards drift slightly but the mutating tx still succeeds. Reads
// gracefully return empty when Redis is unavailable.
//
// Anonymous users are excluded at write time so the public board never
// surfaces device-id account names.

import { redis } from '../db/client.js';
import {
  ANONYMOUS_PROVIDER,
  type LeaderboardScope,
} from '@wandolo/shared';

export const LEADERBOARD_GLOBAL_KEY = 'leaderboard:global';

/** ISO-week key per `2026-W21` style — stable across timezones. */
export function weeklyLeaderboardKey(d: Date = new Date()): string {
  const { year, week } = isoYearWeek(d);
  return `leaderboard:weekly:${year}-${week.toString().padStart(2, '0')}`;
}

export function keyFor(scope: LeaderboardScope, now: Date = new Date()): string {
  return scope === 'weekly' ? weeklyLeaderboardKey(now) : LEADERBOARD_GLOBAL_KEY;
}

export interface LeaderboardWriteInput {
  userId: string;
  xpTotal: number;
  authProvider: string;
  now?: Date;
}

/** Update both boards. No-ops for anonymous users and when Redis is unset. */
export async function recordXpForLeaderboard(input: LeaderboardWriteInput): Promise<void> {
  if (input.authProvider === ANONYMOUS_PROVIDER) return;
  if (!process.env.REDIS_URL) return;
  const now = input.now ?? new Date();
  try {
    const client = redis();
    await Promise.all([
      client.zadd(LEADERBOARD_GLOBAL_KEY, input.xpTotal, input.userId),
      client.zadd(weeklyLeaderboardKey(now), input.xpTotal, input.userId),
    ]);
  } catch {
    // Best-effort. Read path treats missing entries as "not on board yet".
  }
}

/** Remove user from both boards. Used by F-13 DELETE /users/me. */
export async function removeFromLeaderboard(userId: string): Promise<void> {
  if (!process.env.REDIS_URL) return;
  try {
    const client = redis();
    await Promise.all([
      client.zrem(LEADERBOARD_GLOBAL_KEY, userId),
      client.zrem(weeklyLeaderboardKey(), userId),
    ]);
  } catch {
    // Best-effort.
  }
}

export interface RankedUser {
  userId: string;
  xpTotal: number;
}

/** Top-N entries for a scope (highest XP first). */
export async function topN(scope: LeaderboardScope, limit: number): Promise<RankedUser[]> {
  if (!process.env.REDIS_URL) return [];
  try {
    const client = redis();
    // ioredis: ZREVRANGE key 0 N WITHSCORES → [member1, score1, member2, score2, ...]
    const raw = await client.zrevrange(keyFor(scope), 0, limit - 1, 'WITHSCORES');
    const out: RankedUser[] = [];
    for (let i = 0; i < raw.length; i += 2) {
      const userId = raw[i];
      const scoreStr = raw[i + 1];
      if (typeof userId !== 'string' || typeof scoreStr !== 'string') continue;
      const score = Number.parseInt(scoreStr, 10);
      out.push({ userId, xpTotal: Number.isFinite(score) ? score : 0 });
    }
    return out;
  } catch {
    return [];
  }
}

export interface CallerRank {
  rank: number;
  xpTotal: number;
}

/** Caller's 1-based rank + xpTotal in a scope; null when not on the board. */
export async function rankFor(
  scope: LeaderboardScope,
  userId: string,
): Promise<CallerRank | null> {
  if (!process.env.REDIS_URL) return null;
  try {
    const client = redis();
    const key = keyFor(scope);
    const [zeroIndexedRank, scoreStr] = await Promise.all([
      client.zrevrank(key, userId),
      client.zscore(key, userId),
    ]);
    if (zeroIndexedRank === null || scoreStr === null) return null;
    const score = Number.parseInt(scoreStr, 10);
    return {
      rank: zeroIndexedRank + 1,
      xpTotal: Number.isFinite(score) ? score : 0,
    };
  } catch {
    return null;
  }
}

/**
 * ISO 8601 week number — week 1 is the week containing the first Thursday
 * of the year. Returns `{ year, week }` where `year` may differ from the
 * calendar year at year boundaries.
 *
 * Algorithm reference: https://en.wikipedia.org/wiki/ISO_week_date.
 */
export function isoYearWeek(d: Date): { year: number; week: number } {
  // Copy to avoid mutating caller's date.
  const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  // ISO weekday: Mon=1 .. Sun=7. JS getUTCDay: Sun=0 .. Sat=6.
  const dayNum = (date.getUTCDay() + 6) % 7; // Mon=0 .. Sun=6
  // Thursday of the current week defines the year + week.
  date.setUTCDate(date.getUTCDate() - dayNum + 3);
  const isoYear = date.getUTCFullYear();
  // Week 1 = week containing the year's first Thursday.
  const firstThursday = new Date(Date.UTC(isoYear, 0, 4));
  const firstThursdayDayNum = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstThursdayDayNum + 3);
  const diffDays = Math.round((date.getTime() - firstThursday.getTime()) / 86_400_000);
  const week = 1 + Math.round(diffDays / 7);
  return { year: isoYear, week };
}
