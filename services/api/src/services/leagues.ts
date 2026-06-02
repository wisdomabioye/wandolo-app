// Leagues plumbing — durable weekly competitive ladder over the pure domain
// logic in @wandolo/shared/leagues. The DB (`league_memberships`) holds the
// durable state: a user's division per ISO-week, their cohort, and their TRUE
// weekly XP (sum of deltas). We do NOT reuse the weekly leaderboard's score —
// that's lifetime `xpTotal`, which would let high-level users dominate a league
// regardless of activity.
//
// Flow:
//   - recordLeagueXp(): on every XP-earning action (challenge/explore/journal),
//     increment this week's weekly_xp, lazily creating the membership.
//   - getMyLeague(): GET /leagues/me — ensure membership, return cohort standings.
//   - resolveWeek(): weekly cron — promote/relegate each cohort → next week.

import { randomUUID } from 'node:crypto';
import { and, asc, desc, eq, isNull, sql } from 'drizzle-orm';
import {
  ANONYMOUS_PROVIDER,
  LEAGUE_CONFIG,
  LEAGUE_DIVISIONS,
  type LeagueDivision,
  type LeagueMeResponse,
  type LeagueStanding,
  STARTING_DIVISION,
  isBottomDivision,
  isTopDivision,
  resolveWeeklyOutcomes,
} from '@wandolo/shared';
import { db } from '../db/client.js';
import { leagueMemberships, type NewLeagueMembership } from '../db/schema/leagueMemberships.js';
import { leagueResolutions } from '../db/schema/leagueResolutions.js';
import { users } from '../db/schema/users.js';
import { isoYearWeek } from './leaderboard.js';

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/** ISO year-week id, e.g. `2026-W22` — same week boundary as the leaderboard. */
export function leagueWeekId(now: Date = new Date()): string {
  const { year, week } = isoYearWeek(now);
  return `${year}-W${week.toString().padStart(2, '0')}`;
}

const DIVISION_SET: ReadonlySet<string> = new Set(LEAGUE_DIVISIONS);
/** DB `division` text → typed division (CHECK guarantees validity; guard catches corruption). */
function asDivision(value: string): LeagueDivision {
  if (!DIVISION_SET.has(value)) throw new Error(`invalid league division: ${value}`);
  return value as LeagueDivision;
}

/** The user's most recent division (carried across weeks), else the starting one. */
async function latestDivision(userId: string): Promise<LeagueDivision> {
  const [row] = await db()
    .select({ division: leagueMemberships.division })
    .from(leagueMemberships)
    .where(eq(leagueMemberships.userId, userId))
    .orderBy(desc(leagueMemberships.createdAt))
    .limit(1);
  return row ? asDivision(row.division) : STARTING_DIVISION;
}

/** An existing cohort in (weekId, division) with room, else a fresh cohort id. */
async function pickCohort(weekId: string, division: LeagueDivision): Promise<string> {
  const rows = await db()
    .select({ cohortId: leagueMemberships.cohortId, count: sql<number>`count(*)::int` })
    .from(leagueMemberships)
    .where(and(eq(leagueMemberships.weekId, weekId), eq(leagueMemberships.division, division)))
    .groupBy(leagueMemberships.cohortId);
  const open = rows.find((r) => r.count < LEAGUE_CONFIG.cohortSize);
  return open?.cohortId ?? randomUUID();
}

/** Increment this week's weekly XP, lazily assigning a membership on first XP.
 *  `delta` of 0 just ensures the membership exists. May throw. */
async function assignOrIncrement(userId: string, weekId: string, delta: number): Promise<void> {
  const hit = await db()
    .update(leagueMemberships)
    .set({ weeklyXp: sql`${leagueMemberships.weeklyXp} + ${delta}` })
    .where(and(eq(leagueMemberships.userId, userId), eq(leagueMemberships.weekId, weekId)))
    .returning({ id: leagueMemberships.id });
  if (hit.length > 0) return;

  const division = await latestDivision(userId);
  const cohortId = await pickCohort(weekId, division);
  // ON CONFLICT covers a race where a concurrent action inserted between the
  // UPDATE above and this INSERT — fold the delta in rather than overwrite.
  await db()
    .insert(leagueMemberships)
    .values({ userId, weekId, division, cohortId, weeklyXp: delta })
    .onConflictDoUpdate({
      target: [leagueMemberships.userId, leagueMemberships.weekId],
      set: { weeklyXp: sql`${leagueMemberships.weeklyXp} + ${delta}` },
    });
}

export interface LeagueXpInput {
  userId: string;
  xpDelta: number;
  authProvider: string;
  now?: Date;
}

/** Add weekly XP for an action. No-op for anonymous users and non-positive
 *  deltas; best-effort (never throws) so it's safe in a post-commit batch. */
export async function recordLeagueXp(input: LeagueXpInput): Promise<void> {
  if (input.authProvider === ANONYMOUS_PROVIDER || input.xpDelta <= 0) return;
  try {
    await assignOrIncrement(input.userId, leagueWeekId(input.now), input.xpDelta);
  } catch {
    // A missed increment must not fail the user's request (mirrors leaderboard).
  }
}

/** GET /leagues/me — the caller's cohort standings this week. `null` for
 *  anonymous callers (not placed in a league). */
export async function getMyLeague(
  userId: string,
  authProvider: string,
  now: Date = new Date(),
): Promise<LeagueMeResponse | null> {
  if (authProvider === ANONYMOUS_PROVIDER) return null;
  const weekId = leagueWeekId(now);
  await assignOrIncrement(userId, weekId, 0); // ensure membership (0 XP)

  const [mine] = await db()
    .select({ division: leagueMemberships.division, cohortId: leagueMemberships.cohortId })
    .from(leagueMemberships)
    .where(and(eq(leagueMemberships.userId, userId), eq(leagueMemberships.weekId, weekId)))
    .limit(1);
  if (!mine) return null;
  const division = asDivision(mine.division);

  const rows = await db()
    .select({
      userId: leagueMemberships.userId,
      weeklyXp: leagueMemberships.weeklyXp,
      displayName: users.displayName,
    })
    .from(leagueMemberships)
    .innerJoin(users, eq(users.id, leagueMemberships.userId))
    .where(
      and(
        eq(leagueMemberships.weekId, weekId),
        eq(leagueMemberships.division, division),
        eq(leagueMemberships.cohortId, mine.cohortId),
        isNull(users.deletedAt), // soft-deleted accounts never show in standings
      ),
    )
    .orderBy(desc(leagueMemberships.weeklyXp), asc(leagueMemberships.userId));

  const members = rows.map((r, i) => ({
    rank: i + 1,
    userId: r.userId,
    displayName: r.displayName?.trim() || `Explorer #${r.userId.slice(0, 8)}`,
    weeklyXp: r.weeklyXp,
    isMe: r.userId === userId,
  }));

  return {
    weekId,
    division,
    members,
    myRank: members.find((m) => m.isMe)?.rank ?? members.length,
    promoteCount: isTopDivision(division) ? 0 : LEAGUE_CONFIG.promoteCount,
    relegateCount: isBottomDivision(division) ? 0 : LEAGUE_CONFIG.relegateCount,
  };
}

export interface RolloverSummary {
  cohorts: number;
  /** Active members (earned XP this week) that were ranked + carried forward. */
  active: number;
  /** Inactive members (0 weekly XP) dropped — not carried into the new week. */
  dropped: number;
  promoted: number;
  relegated: number;
  stayed: number;
}

/**
 * Roll a closed league week over into the next: rank each cohort, apply
 * promotions/relegations, and seed `nextWeekId`'s memberships. Called by the
 * scheduler/CLI via `rolloverDueWeek`.
 *
 * ACTIVE-ONLY: only members who earned XP this week (weekly_xp > 0) are ranked
 * and carried forward. Inactive members are dropped — they re-enter at their
 * last division (via `latestDivision`) when they next earn XP — so cohorts stay
 * populated by real competitors instead of accumulating 0-XP ghosts. Soft-
 * deleted accounts are excluded entirely. Idempotent: next-week rows already
 * present (a user active in the new week before this runs) are left untouched.
 */
export async function rolloverLeagueWeek(
  closingWeekId: string,
  nextWeekId: string,
): Promise<RolloverSummary> {
  const rows = await db()
    .select({
      userId: leagueMemberships.userId,
      division: leagueMemberships.division,
      cohortId: leagueMemberships.cohortId,
      weeklyXp: leagueMemberships.weeklyXp,
    })
    .from(leagueMemberships)
    .innerJoin(users, eq(users.id, leagueMemberships.userId))
    // Soft-deleted accounts are never resolved or carried into the next week.
    .where(and(eq(leagueMemberships.weekId, closingWeekId), isNull(users.deletedAt)));

  const active = rows.filter((r) => r.weeklyXp > 0);

  // Group active members by (division, cohortId).
  const cohorts = new Map<string, { division: LeagueDivision; standings: LeagueStanding[] }>();
  for (const r of active) {
    const division = asDivision(r.division);
    const key = `${division}::${r.cohortId}`;
    let g = cohorts.get(key);
    if (!g) {
      g = { division, standings: [] };
      cohorts.set(key, g);
    }
    g.standings.push({ userId: r.userId, weeklyXp: r.weeklyXp });
  }

  const summary: RolloverSummary = {
    cohorts: cohorts.size,
    active: active.length,
    dropped: rows.length - active.length,
    promoted: 0,
    relegated: 0,
    stayed: 0,
  };
  const landing = new Map<LeagueDivision, string[]>(); // toDivision → userIds

  for (const g of cohorts.values()) {
    for (const o of resolveWeeklyOutcomes(g.standings, g.division)) {
      if (o.movement === 'promoted') summary.promoted++;
      else if (o.movement === 'relegated') summary.relegated++;
      else summary.stayed++;
      const list = landing.get(o.toDivision) ?? [];
      list.push(o.userId);
      landing.set(o.toDivision, list);
    }
  }

  // Re-cohort each landing division into chunks of cohortSize for next week.
  const newRows: NewLeagueMembership[] = [];
  for (const [division, userIds] of landing) {
    const sorted = [...userIds].sort();
    for (let i = 0; i < sorted.length; i += LEAGUE_CONFIG.cohortSize) {
      const cohortId = randomUUID();
      for (const userId of sorted.slice(i, i + LEAGUE_CONFIG.cohortSize)) {
        newRows.push({ userId, weekId: nextWeekId, division, cohortId, weeklyXp: 0 });
      }
    }
  }
  if (newRows.length > 0) {
    await db().insert(leagueMemberships).values(newRows).onConflictDoNothing();
  }
  return summary;
}

export interface RolloverResult {
  /** True if this call performed the rollover; false if the week was already done. */
  rolledOver: boolean;
  closingWeekId: string;
  nextWeekId: string;
  summary?: RolloverSummary;
}

/** Roll over the week that closed before `now`, unless it already happened.
 *  Idempotent + catch-up: the `league_resolutions` marker is checked first and
 *  written only after a successful rollover, so restarts retry and concurrent
 *  ticks (one process or many) are harmless — `rolloverLeagueWeek` is itself
 *  idempotent. This is what the in-process scheduler and the CLI both call. */
export async function rolloverDueWeek(now: Date = new Date()): Promise<RolloverResult> {
  const closingWeekId = leagueWeekId(new Date(now.getTime() - WEEK_MS));
  const nextWeekId = leagueWeekId(now);

  const already = await db()
    .select({ weekId: leagueResolutions.weekId })
    .from(leagueResolutions)
    .where(eq(leagueResolutions.weekId, closingWeekId))
    .limit(1);
  if (already.length > 0) return { rolledOver: false, closingWeekId, nextWeekId };

  const summary = await rolloverLeagueWeek(closingWeekId, nextWeekId);
  await db().insert(leagueResolutions).values({ weekId: closingWeekId }).onConflictDoNothing();
  return { rolledOver: true, closingWeekId, nextWeekId, summary };
}
