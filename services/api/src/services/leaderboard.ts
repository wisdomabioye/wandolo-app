// J-01 — Leaderboard service (Redis sorted sets).
//
// ONE board: `leaderboard:global` — all-time, scored by `users.xpTotal`. The
// weekly competition is Leagues (cohort-based, true weekly XP, DB-backed), so a
// flat weekly board was retired (it was redundant with leagues, mislabeled —
// it scored by lifetime XP — and leaked a never-expiring Redis key per week).
// `LeaderboardScope` stays an enum for future scopes (friends/continental, J-02).
//
// Writes are fire-and-forget per call site (best-effort): if Redis is down
// the board drifts slightly but the mutating tx still succeeds. Reads
// gracefully return empty when Redis is unavailable.
//
// Anonymous users are excluded at write time so the public board never
// surfaces device-id account names.

import { and, inArray, isNull } from 'drizzle-orm';
import { db, redis } from '../db/client.js';
import {
  ANONYMOUS_PROVIDER,
  type LeaderboardEntry,
  type LeaderboardScope,
} from '@wandolo/shared';
import { users } from '../db/schema/users.js';
import { acceptedFriendIds } from './friends.js';

type Database = ReturnType<typeof db>;

export const LEADERBOARD_GLOBAL_KEY = 'leaderboard:global';

/** Redis key for a Redis-backed scope. The `friends` board is computed from
 *  Postgres (small, authoritative set), so it has no Redis key. */
export function keyFor(scope: LeaderboardScope): string {
  switch (scope) {
    case 'global':
      return LEADERBOARD_GLOBAL_KEY;
    case 'friends':
      throw new Error('keyFor: the friends board is Postgres-backed, not Redis');
  }
}

/** A board entry's public name — the trimmed display name, or a stable,
 *  id-derived `Explorer #…` handle so the board never leaks email/id surface
 *  and stays readable for users who never set a name. */
export function resolveDisplayName(userId: string, displayName: string | null): string {
  return displayName?.trim() || `Explorer #${userId.slice(0, 8)}`;
}

export interface LeaderboardWriteInput {
  userId: string;
  xpTotal: number;
  authProvider: string;
}

/** Update the global board. No-ops for anonymous users and when Redis is unset. */
export async function recordXpForLeaderboard(input: LeaderboardWriteInput): Promise<void> {
  if (input.authProvider === ANONYMOUS_PROVIDER) return;
  if (!process.env.REDIS_URL) return;
  try {
    await redis().zadd(LEADERBOARD_GLOBAL_KEY, input.xpTotal, input.userId);
  } catch {
    // Best-effort. Read path treats missing entries as "not on board yet".
  }
}

/** Remove user from the global board. Used by F-13 DELETE /users/me. */
export async function removeFromLeaderboard(userId: string): Promise<void> {
  if (!process.env.REDIS_URL) return;
  try {
    await redis().zrem(LEADERBOARD_GLOBAL_KEY, userId);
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

export interface ScopedLeaderboard {
  entries: LeaderboardEntry[];
  /** The caller's rank in this scope, or null when they don't appear. */
  caller: CallerRank | null;
}

/**
 * Friends board (J-02): the caller + their accepted friends ranked by lifetime
 * XP. Postgres-backed (the set is small + bounded), so it's authoritative and
 * needs no Redis — and it never depends on the best-effort global board writes.
 * The caller is always included, so they always see where they stand.
 */
export async function friendsLeaderboard(
  database: Database,
  userId: string,
  limit: number,
): Promise<ScopedLeaderboard> {
  const ids = [userId, ...(await acceptedFriendIds(database, userId))];
  const rows = await database
    .select({ id: users.id, displayName: users.displayName, xpTotal: users.xpTotal })
    .from(users)
    .where(and(inArray(users.id, ids), isNull(users.deletedAt)));

  // Highest XP first; tie-break by id (always distinct) so ranks are deterministic.
  rows.sort((a, b) => b.xpTotal - a.xpTotal || (a.id < b.id ? -1 : 1));

  const entries: LeaderboardEntry[] = rows.slice(0, limit).map((r, i) => ({
    rank: i + 1,
    userId: r.id,
    displayName: resolveDisplayName(r.id, r.displayName),
    xpTotal: r.xpTotal,
  }));

  const callerIndex = rows.findIndex((r) => r.id === userId);
  const caller =
    callerIndex >= 0 ? { rank: callerIndex + 1, xpTotal: rows[callerIndex]!.xpTotal } : null;

  return { entries, caller };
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
