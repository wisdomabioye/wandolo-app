// Anonymous→account progress merge. Resolves the split-progress bug: when an
// anonymous session signs into an account that already exists (the
// ACCOUNT_ALREADY_LINKED fallback in the mobile `linkOrLogin`), the anon row's
// progress was abandoned — so re-visiting those countries under the real
// account re-awarded XP. This moves the anon's data into the target account,
// recomputes XP deterministically, then soft-deletes the anon row (reaped later
// by `purgeDeletedUsers`).
//
// Design notes:
//   - Single transaction; all reads/writes go through `tx` so re-evaluation
//     (achievements, path completion, star stats) sees the merged-but-uncommitted
//     state — NOT the global `db()`, which wouldn't.
//   - Idempotent: if the source is already gone/soft-deleted, it's a no-op that
//     returns the (live) target unchanged.
//   - XP is RECOMPUTED from facts via `recomputeXpTotal` (never summed from the
//     two live totals): challenge base from `score`, achievements counted once.

import { and, eq, inArray, isNull, sql } from 'drizzle-orm';
import {
  calculateLevel,
  recomputeXpTotal,
  ANONYMOUS_PROVIDER,
  CHALLENGE_QUESTION_COUNT,
  type Achievement,
  type User,
} from '@wandolo/shared';
import { db } from '../db/client.js';
import { achievements } from '../db/schema/achievements.js';
import { challengeResults } from '../db/schema/challengeResults.js';
import { countries } from '../db/schema/countries.js';
import { leagueMemberships } from '../db/schema/leagueMemberships.js';
import { learningPaths } from '../db/schema/learningPaths.js';
import { pathCompletions } from '../db/schema/pathCompletions.js';
import { userAchievements } from '../db/schema/userAchievements.js';
import { userProgress } from '../db/schema/userProgress.js';
import { userProgressVisits } from '../db/schema/userProgressVisits.js';
import { users } from '../db/schema/users.js';
import { AppError } from '../plugins/errorHandler.js';
import { isCriteriaMet, type UserStatsSnapshot } from './achievementCheck.js';
import { starStatsFromScores } from './challengeStars.js';
import { recordXpForLeaderboard } from './leaderboard.js';

export interface MergeResult {
  /** False when there was nothing to merge (source already gone) — still success. */
  merged: boolean;
  /** The target account after the merge (or unchanged when `merged` is false). */
  targetUser: User;
}

const minDate = (a: Date, b: Date): Date => (a <= b ? a : b);
const maxDate = (a: Date, b: Date): Date => (a >= b ? a : b);
const minNullable = (a: Date | null, b: Date | null): Date | null =>
  a && b ? minDate(a, b) : (a ?? b);
const maxNullable = (a: Date | null, b: Date | null): Date | null =>
  a && b ? maxDate(a, b) : (a ?? b);

/** Merge the anonymous `sourceId` account into `targetId`, then soft-delete the
 *  source. Throws if the source isn't an anonymous account or the target isn't
 *  a live user. A source that's already gone is a no-op (idempotent retry). */
export async function mergeAnonymousInto(opts: {
  sourceId: string;
  targetId: string;
  now?: Date;
}): Promise<MergeResult> {
  const { sourceId, targetId } = opts;
  const now = opts.now ?? new Date();
  if (sourceId === targetId) {
    throw new AppError('VALIDATION_ERROR', 'Cannot merge an account into itself.');
  }

  const result = await db().transaction(async (tx) => {
    const [target] = await tx
      .select()
      .from(users)
      .where(and(eq(users.id, targetId), isNull(users.deletedAt)))
      .limit(1)
      .for('update');
    if (!target) throw new AppError('NOT_FOUND', 'Target account not found.');

    const [source] = await tx
      .select()
      .from(users)
      .where(eq(users.id, sourceId))
      .limit(1)
      .for('update');
    // Already merged/purged, or never existed → idempotent no-op.
    if (!source || source.deletedAt !== null) return { merged: false, targetUser: target };
    if (source.authProvider !== ANONYMOUS_PROVIDER) {
      throw new AppError('VALIDATION_ERROR', 'Merge source must be an anonymous account.');
    }

    // ── 1. user_progress (+ visits): per-country reconcile ──────────────────
    const srcProgress = await tx
      .select()
      .from(userProgress)
      .where(eq(userProgress.userId, sourceId));
    const tgtProgress = await tx
      .select()
      .from(userProgress)
      .where(eq(userProgress.userId, targetId));
    const tgtByCountry = new Map(tgtProgress.map((p) => [p.countryId, p]));

    for (const s of srcProgress) {
      const t = tgtByCountry.get(s.countryId);
      if (!t) {
        // No conflict — hand the row (and its visits, via userProgressId) over.
        await tx
          .update(userProgress)
          .set({ userId: targetId })
          .where(eq(userProgress.id, s.id));
      } else {
        // Conflict — fold source into target's row, then move visits + drop source.
        await tx
          .update(userProgress)
          .set({
            firstExploredAt: minDate(t.firstExploredAt, s.firstExploredAt),
            lastVisitedAt: maxDate(t.lastVisitedAt, s.lastVisitedAt),
            completed: t.completed || s.completed,
            challengeAttempted: t.challengeAttempted || s.challengeAttempted,
            challengeBestScore: Math.max(t.challengeBestScore ?? 0, s.challengeBestScore ?? 0),
            challengeAttempts: t.challengeAttempts + s.challengeAttempts,
            lastChallengeAt: maxNullable(t.lastChallengeAt, s.lastChallengeAt),
            savedToJournal: t.savedToJournal || s.savedToJournal,
            journalNote: t.journalNote ?? s.journalNote,
            journalSavedAt: minNullable(t.journalSavedAt, s.journalSavedAt),
          })
          .where(eq(userProgress.id, t.id));
        await tx
          .update(userProgressVisits)
          .set({ userProgressId: t.id })
          .where(eq(userProgressVisits.userProgressId, s.id));
        await tx.delete(userProgress).where(eq(userProgress.id, s.id));
      }
    }

    // ── 2. challenge_results: append-only, just reassign ────────────────────
    await tx
      .update(challengeResults)
      .set({ userId: targetId })
      .where(eq(challengeResults.userId, sourceId));

    // ── 3. user_achievements: reassign if target lacks it, else drop dup ────
    {
      const src = await tx
        .select({ achievementId: userAchievements.achievementId })
        .from(userAchievements)
        .where(eq(userAchievements.userId, sourceId));
      const tgt = await tx
        .select({ achievementId: userAchievements.achievementId })
        .from(userAchievements)
        .where(eq(userAchievements.userId, targetId));
      const tgtSet = new Set(tgt.map((r) => r.achievementId));
      const move = src.filter((r) => !tgtSet.has(r.achievementId)).map((r) => r.achievementId);
      const drop = src.filter((r) => tgtSet.has(r.achievementId)).map((r) => r.achievementId);
      if (move.length > 0) {
        await tx
          .update(userAchievements)
          .set({ userId: targetId })
          .where(and(eq(userAchievements.userId, sourceId), inArray(userAchievements.achievementId, move)));
      }
      if (drop.length > 0) {
        await tx
          .delete(userAchievements)
          .where(and(eq(userAchievements.userId, sourceId), inArray(userAchievements.achievementId, drop)));
      }
    }

    // ── 4. path_completions: same dedupe-by-(user,path) ─────────────────────
    {
      const src = await tx
        .select({ pathId: pathCompletions.pathId })
        .from(pathCompletions)
        .where(eq(pathCompletions.userId, sourceId));
      const tgt = await tx
        .select({ pathId: pathCompletions.pathId })
        .from(pathCompletions)
        .where(eq(pathCompletions.userId, targetId));
      const tgtSet = new Set(tgt.map((r) => r.pathId));
      const move = src.filter((r) => !tgtSet.has(r.pathId)).map((r) => r.pathId);
      const drop = src.filter((r) => tgtSet.has(r.pathId)).map((r) => r.pathId);
      if (move.length > 0) {
        await tx
          .update(pathCompletions)
          .set({ userId: targetId })
          .where(and(eq(pathCompletions.userId, sourceId), inArray(pathCompletions.pathId, move)));
      }
      if (drop.length > 0) {
        await tx
          .delete(pathCompletions)
          .where(and(eq(pathCompletions.userId, sourceId), inArray(pathCompletions.pathId, drop)));
      }
    }

    // ── 5. league_memberships: sum weeklyXp per week ────────────────────────
    const srcLeagues = await tx
      .select()
      .from(leagueMemberships)
      .where(eq(leagueMemberships.userId, sourceId));
    const tgtLeagues = await tx
      .select()
      .from(leagueMemberships)
      .where(eq(leagueMemberships.userId, targetId));
    const tgtWeeks = new Set(tgtLeagues.map((l) => l.weekId));
    for (const l of srcLeagues) {
      if (tgtWeeks.has(l.weekId)) {
        await tx
          .update(leagueMemberships)
          .set({ weeklyXp: sql`${leagueMemberships.weeklyXp} + ${l.weeklyXp}` })
          .where(and(eq(leagueMemberships.userId, targetId), eq(leagueMemberships.weekId, l.weekId)));
        await tx
          .delete(leagueMemberships)
          .where(and(eq(leagueMemberships.userId, sourceId), eq(leagueMemberships.weekId, l.weekId)));
      } else {
        await tx
          .update(leagueMemberships)
          .set({ userId: targetId })
          .where(and(eq(leagueMemberships.userId, sourceId), eq(leagueMemberships.weekId, l.weekId)));
      }
    }

    // ── 6. Re-derive merged facts (now all under target) ────────────────────
    const mergedProgress = await tx
      .select({
        countryId: userProgress.countryId,
        completed: userProgress.completed,
        // journal XP is awarded once per EVER-saved country, so recompute counts
        // `journalSavedAt` (immutable first-save marker), not the live flag.
        journalSavedAt: userProgress.journalSavedAt,
        continent: countries.continent,
      })
      .from(userProgress)
      .innerJoin(countries, eq(countries.id, userProgress.countryId))
      .where(eq(userProgress.userId, targetId));

    const mergedResults = await tx
      .select({ countryId: challengeResults.countryId, score: challengeResults.score })
      .from(challengeResults)
      .where(eq(challengeResults.userId, targetId));

    const completedCountryIds = new Set(
      mergedProgress.filter((p) => p.completed).map((p) => p.countryId),
    );
    const continentsTouched = Array.from(new Set(mergedProgress.map((p) => p.continent)));

    // Best score per country → star stats (in-tx, can't use the db()-bound helper).
    const bestByCountry = new Map<string, number>();
    for (const r of mergedResults) {
      bestByCountry.set(r.countryId, Math.max(bestByCountry.get(r.countryId) ?? 0, r.score));
    }
    const starStats = starStatsFromScores(bestByCountry);

    // ── 7. Re-evaluate achievements on the COMBINED stats ───────────────────
    const perfectScores = mergedResults.filter((r) => r.score >= CHALLENGE_QUESTION_COUNT).length;
    const snapshot: UserStatsSnapshot = {
      countriesExplored: mergedProgress.length,
      challengesCompleted: mergedResults.length,
      perfectScores,
      streakDays: Math.max(source.streakDays, target.streakDays),
      continentsTouched,
      totalStars: starStats.totalStars,
      countriesMastered: starStats.countriesMastered,
    };
    const allAchievements = (await tx.select().from(achievements)) as Achievement[];
    const unlockedRows = await tx
      .select({ achievementId: userAchievements.achievementId })
      .from(userAchievements)
      .where(eq(userAchievements.userId, targetId));
    const unlockedIds = new Set(unlockedRows.map((r) => r.achievementId));
    const newlyUnlocked = allAchievements.filter(
      (a) => !unlockedIds.has(a.id) && isCriteriaMet(a, snapshot),
    );
    if (newlyUnlocked.length > 0) {
      await tx
        .insert(userAchievements)
        .values(newlyUnlocked.map((a) => ({ userId: targetId, achievementId: a.id, unlockedAt: now })))
        .onConflictDoNothing();
    }
    const achievementXp =
      allAchievements
        .filter((a) => unlockedIds.has(a.id))
        .reduce((s, a) => s + a.xpReward, 0) +
      newlyUnlocked.reduce((s, a) => s + a.xpReward, 0);

    // ── 8. Re-evaluate path completions on the COMBINED completed set ───────
    const activePaths = await tx
      .select({ id: learningPaths.id, countryIds: learningPaths.countryIds })
      .from(learningPaths)
      .where(eq(learningPaths.isActive, true));
    const completedPathRows = await tx
      .select({ pathId: pathCompletions.pathId })
      .from(pathCompletions)
      .where(eq(pathCompletions.userId, targetId));
    const completedPathIds = new Set(completedPathRows.map((r) => r.pathId));
    const newlyCompletedPaths = activePaths.filter(
      (p) =>
        !completedPathIds.has(p.id) &&
        p.countryIds.length > 0 &&
        p.countryIds.every((cid) => completedCountryIds.has(cid)),
    );
    if (newlyCompletedPaths.length > 0) {
      await tx
        .insert(pathCompletions)
        .values(newlyCompletedPaths.map((p) => ({ userId: targetId, pathId: p.id, completedAt: now })))
        .onConflictDoNothing();
    }
    const pathCompletionCount = completedPathIds.size + newlyCompletedPaths.length;

    // ── 9. Deterministic XP + counters → persist target ─────────────────────
    const xpTotal = recomputeXpTotal({
      countriesExplored: mergedProgress.length,
      profilesCompleted: completedCountryIds.size,
      journalSaves: mergedProgress.filter((p) => p.journalSavedAt !== null).length,
      challengeScores: mergedResults.map((r) => r.score),
      pathCompletions: pathCompletionCount,
      achievementXp,
    });
    const streakDays = Math.max(source.streakDays, target.streakDays);
    const streakLastDate = maxNullable(source.streakLastDate, target.streakLastDate);

    const [updatedTarget] = await tx
      .update(users)
      .set({
        xpTotal,
        level: calculateLevel(xpTotal),
        streakDays,
        streakLastDate,
        countriesExploredCount: mergedProgress.length,
        challengesCompletedCount: mergedResults.length,
        perfectScoresCount: perfectScores,
        continentsTouched,
      })
      .where(eq(users.id, targetId))
      .returning();

    // ── 10. Soft-delete the source + FREE its device id ─────────────────────
    // `users_provider_uid_uniq` is a FULL unique index, so a soft-deleted anon
    // would otherwise hold its `authProviderUid` (the device id) until the purge
    // cron runs — blocking that device from ever starting a fresh anon session
    // (and `POST /auth/anonymous` would resurrect this dead row). Rewrite the uid
    // to a unique tombstone to release the device id immediately.
    await tx
      .update(users)
      .set({ deletedAt: now, authProviderUid: `merged:${sourceId}` })
      .where(eq(users.id, sourceId));

    return { merged: true, targetUser: updatedTarget! };
  });

  // Post-commit: the target's lifetime XP changed, so refresh its leaderboard
  // entry (no-op for anon targets / when Redis is unset). The anon source was
  // never on the board. Best-effort — never fails the merge.
  if (result.merged) {
    await recordXpForLeaderboard({
      userId: result.targetUser.id,
      xpTotal: result.targetUser.xpTotal,
      authProvider: result.targetUser.authProvider,
    });
  }
  return result;
}
