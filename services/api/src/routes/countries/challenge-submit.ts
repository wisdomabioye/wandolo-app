// POST /countries/:id/challenge/submit — per H-02.
//
// Anti-cheat: the question IDs in the submission must match the set this
// user was served by GET /countries/:id/challenge (cached in Redis 5 min).
// If REDIS_URL is unset, the cache check is skipped (dev/test fallback).
//
// Side-effects (all inside one Postgres transaction):
//   - INSERT challenge_results row (with questionIdsSeen).
//   - UPDATE users.xpTotal, level, streakDays, streakLastDate,
//     challengesCompletedCount, perfectScoresCount.
//   - Evaluate achievements (`isCriteriaMet`) and INSERT user_achievements
//     onConflictDoNothing — mirrors the F-04 pattern. XP from any newly
//     unlocked achievement is added to xpTotal in the same tx.
//
// Post-tx (best-effort):
//   - Delete the anti-cheat cache key (prevents replay even within TTL).
//   - Invalidate progress/stats cache.

import type { FastifyPluginAsync } from 'fastify';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import { z } from 'zod';
import {
  type Achievement,
  CHALLENGE_PATHS,
  CHALLENGE_QUESTION_COUNT,
  ChallengeSubmitRequestSchema,
  type ChallengeSubmitResponse,
  calculateLevel,
  levelUpResult,
  challengeXp,
  starsForScore,
} from '@wandolo/shared';
import { cacheDelete, cacheGet } from '../../cache.js';
import { db } from '../../db/client.js';
import { achievements } from '../../db/schema/achievements.js';
import { challengeQuestions } from '../../db/schema/challengeQuestions.js';
import { challengeResults } from '../../db/schema/challengeResults.js';
import { countries } from '../../db/schema/countries.js';
import { userAchievements } from '../../db/schema/userAchievements.js';
import { users } from '../../db/schema/users.js';
import { AppError } from '../../plugins/errorHandler.js';
import { validateBody, validateParams } from '../../plugins/validateBody.js';
import {
  isCriteriaMet,
  type UserStatsSnapshot,
} from '../../services/achievementCheck.js';
import {
  achievementsListCacheKey,
  challengeActiveCacheKey,
  pathsListCacheKey,
  progressStatsCacheKey,
  recentChallengeResultsCacheKey,
} from '../../services/cacheKeys.js';
import { trackEvent } from '../../services/analytics.js';
import { ANTI_CHEAT_WINDOWS } from '../../services/antiCheat.js';
import { logXpAward } from '../../services/forensicLog.js';
import { assertWithinRate } from '../../services/rateLimitGuard.js';
import { starStatsForUser } from '../../services/challengeStars.js';
import { buildCountryLookup } from '../../services/countryLookup.js';
import { recordXpForLeaderboard } from '../../services/leaderboard.js';
import { recordLeagueXp } from '../../services/leagues.js';
import { tickStreak } from '../../services/streak.js';

const ParamsSchema = z.object({ id: z.string().min(2).max(36) });

const challengeSubmitRoute: FastifyPluginAsync = async (fastify) => {
  fastify.post(
    CHALLENGE_PATHS.submit,
    { preHandler: fastify.authenticate },
    async (req, reply) => {
      const { id } = validateParams(req.params, ParamsSchema);
      const body = validateBody(req.body, ChallengeSubmitRequestSchema);
      const userId = req.user!.id;
      const now = new Date();

      const lookup = buildCountryLookup(id);
      if (!lookup) {
        throw new AppError('NOT_FOUND', `Country '${id}' not found.`);
      }
      const country = (
        await db()
          .select({ id: countries.id, continent: countries.continent })
          .from(countries)
          .where(and(lookup, eq(countries.isActive, true)))
          .limit(1)
      )[0];
      if (!country) {
        throw new AppError('NOT_FOUND', `Country '${id}' not found.`);
      }

      // O-07 rate guard: reject rapid-fire submits (XP farming). The recent
      // attempt timestamps come from challenge_results — the durable source the
      // pure detector reads (no separate event store needed).
      const recentSubmits = await db()
        .select({ at: challengeResults.completedAt })
        .from(challengeResults)
        .where(eq(challengeResults.userId, userId))
        .orderBy(desc(challengeResults.completedAt))
        .limit(ANTI_CHEAT_WINDOWS.challengeSubmit.threshold + 1);
      assertWithinRate({
        logger: req.log,
        userId,
        surface: 'challenge_submit',
        recent: recentSubmits.map((r) => r.at),
        window: ANTI_CHEAT_WINDOWS.challengeSubmit,
      });

      // Anti-cheat: the served IDs must be in the cache (when available).
      // Redis unavailable → trust the per-question country check below.
      const submittedIds = body.answers.map((a) => a.questionId);
      if (process.env.REDIS_URL) {
        const activeIds = await cacheGet<string[]>(
          challengeActiveCacheKey(userId, country.id),
        );
        if (!activeIds || activeIds.length !== CHALLENGE_QUESTION_COUNT) {
          throw new AppError(
            'VALIDATION_ERROR',
            'Challenge session expired or never opened. Start a new challenge.',
          );
        }
        const activeSet = new Set(activeIds);
        for (const qid of submittedIds) {
          if (!activeSet.has(qid)) {
            throw new AppError(
              'VALIDATION_ERROR',
              'One or more answers reference questions not served in this session.',
              'answers',
            );
          }
        }
      }

      // Load the questions referenced in the submission. We accept inactive
      // questions here because they may have been active at GET time.
      const qRows = await db()
        .select()
        .from(challengeQuestions)
        .where(inArray(challengeQuestions.id, submittedIds));
      if (qRows.length !== CHALLENGE_QUESTION_COUNT) {
        throw new AppError(
          'VALIDATION_ERROR',
          'One or more questionIds are unknown.',
          'answers',
        );
      }
      for (const q of qRows) {
        if (q.countryId !== country.id) {
          throw new AppError(
            'VALIDATION_ERROR',
            'One or more answers reference a question from a different country.',
            'answers',
          );
        }
      }

      const qById = new Map(qRows.map((q) => [q.id, q]));

      // Score each answer; build the response.results array in submission order.
      const results = body.answers.map((a) => {
        const q = qById.get(a.questionId)!;
        return {
          questionId: a.questionId,
          correct: q.correctIndex === a.answer,
          correctAnswer: q.correctIndex,
        };
      });
      const score = results.filter((r) => r.correct).length;
      const isPerfect = score === CHALLENGE_QUESTION_COUNT;
      const stars = starsForScore(score, CHALLENGE_QUESTION_COUNT);
      const baseXp = challengeXp(score);
      // Star-collection achievement stats, folding this in-flight attempt (its
      // challenge_results row isn't inserted until inside the tx, below).
      const starStats = await starStatsForUser(userId, { countryId: country.id, score });

      const txOutcome = await db().transaction(async (tx) => {
        const userRows = await tx
          .select()
          .from(users)
          // Reject a merged/deleted account's token (merged anon = soft-deleted).
          .where(and(eq(users.id, userId), isNull(users.deletedAt)))
          .limit(1);
        const user = userRows[0];
        if (!user) {
          throw new AppError('AUTH_REQUIRED', 'User no longer exists.');
        }

        const streak = tickStreak(user.streakLastDate, user.streakDays, now);
        const newChallengesCompleted = user.challengesCompletedCount + 1;
        const newPerfectScores = user.perfectScoresCount + (isPerfect ? 1 : 0);

        const xpBefore = user.xpTotal;
        const xpAfter = xpBefore + baseXp;

        const stats: UserStatsSnapshot = {
          countriesExplored: user.countriesExploredCount,
          challengesCompleted: newChallengesCompleted,
          perfectScores: newPerfectScores,
          streakDays: streak.streakDays,
          continentsTouched: user.continentsTouched,
          totalStars: starStats.totalStars,
          countriesMastered: starStats.countriesMastered,
        };
        const allAchievements = (await tx
          .select()
          .from(achievements)) as Achievement[];
        const alreadyUnlocked = await tx
          .select({ achievementId: userAchievements.achievementId })
          .from(userAchievements)
          .where(eq(userAchievements.userId, userId));
        const alreadyUnlockedIds = new Set(alreadyUnlocked.map((r) => r.achievementId));
        const newlyUnlocked = allAchievements.filter(
          (a) => !alreadyUnlockedIds.has(a.id) && isCriteriaMet(a, stats),
        );
        const achievementXp = newlyUnlocked.reduce((s, a) => s + a.xpReward, 0);

        if (newlyUnlocked.length > 0) {
          await tx
            .insert(userAchievements)
            .values(
              newlyUnlocked.map((a) => ({
                userId,
                achievementId: a.id,
                unlockedAt: now,
              })),
            )
            .onConflictDoNothing();
        }

        const finalXp = xpAfter + achievementXp;
        const { leveledUp, newLevel } = levelUpResult(xpBefore, finalXp);

        await tx.insert(challengeResults).values({
          userId,
          countryId: country.id,
          score,
          totalQuestions: CHALLENGE_QUESTION_COUNT,
          timeSeconds: body.timeSeconds,
          xpEarned: baseXp + achievementXp,
          questionIdsSeen: submittedIds,
        });

        await tx
          .update(users)
          .set({
            xpTotal: finalXp,
            level: calculateLevel(finalXp),
            streakDays: streak.streakDays,
            streakLastDate: streak.streakLastDate,
            challengesCompletedCount: newChallengesCompleted,
            perfectScoresCount: newPerfectScores,
          })
          .where(eq(users.id, userId));

        const response: ChallengeSubmitResponse = {
          score,
          totalQuestions: CHALLENGE_QUESTION_COUNT,
          stars,
          xpEarned: baseXp + achievementXp,
          newXpTotal: finalXp,
          newLevel,
          leveledUp,
          unlockedAchievements: newlyUnlocked,
          results,
        };
        return response;
      });

      logXpAward(req.log, {
        userId,
        source: 'challenge',
        amount: txOutcome.xpEarned,
        newTotal: txOutcome.newXpTotal,
      });

      await Promise.all([
        cacheDelete(challengeActiveCacheKey(userId, country.id)),
        cacheDelete(progressStatsCacheKey(userId)),
        cacheDelete(achievementsListCacheKey(userId)),
        // H-00 recent-results feed now has a new row at its head.
        cacheDelete(recentChallengeResultsCacheKey(userId)),
        // Paths list shows per-path stars (best-of from challenge_results),
        // which this attempt may have just raised — drop the stale list.
        cacheDelete(pathsListCacheKey(userId)),
        // Leaderboards (J-01). Best-effort; failure doesn't fail the request.
        recordXpForLeaderboard({
          userId,
          xpTotal: txOutcome.newXpTotal,
          authProvider: req.user!.authProvider,
        }),
        // Leagues — true weekly XP (the delta earned this attempt).
        recordLeagueXp({
          userId,
          xpDelta: txOutcome.xpEarned,
          authProvider: req.user!.authProvider,
        }),
      ]);

      // Analytics (O-05/O-06). No-op in V1; PostHog wiring lands later.
      trackEvent(req, 'challenge_completed', {
        countryId: country.id,
        score: txOutcome.score,
        timeSeconds: body.timeSeconds,
        xpEarned: txOutcome.xpEarned,
      });
      if (txOutcome.xpEarned > 0) {
        trackEvent(req, 'xp_earned', { amount: txOutcome.xpEarned, source: 'challenge' });
      }
      if (txOutcome.leveledUp) {
        trackEvent(req, 'level_up', { newLevel: txOutcome.newLevel });
      }
      for (const a of txOutcome.unlockedAchievements) {
        trackEvent(req, 'achievement_unlocked', { slug: a.slug });
      }

      return reply.code(200).send({ success: true, data: txOutcome });
    },
  );
};

export default challengeSubmitRoute;
