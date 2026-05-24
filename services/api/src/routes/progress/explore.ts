// POST /progress/explore — record an exploration, award XP, evaluate
// achievements, return deltas. Per F-04 + 07-GAMIFICATION §2.
//
// Authoritative source for: progress.firstExploredAt, lastVisitedAt,
// users.xpTotal, users.level, users.streakDays, users.countries_explored_count,
// users.continents_touched, users.perfect_scores_count (unaffected here).
//
// Transactional invariants enforced inside a single Drizzle .transaction():
//   - country lookup + progress row INSERT/SELECT + visit append + user
//     counter update all share one snapshot.
//   - Achievement evaluation runs on the post-update snapshot, then those
//     unlocks INSERT into user_achievements and award xpReward in the same tx.
//
// Out of scope for F-04 (lands in F-15 / J-*): daily-exploration cap,
// leaderboard sorted-set updates, PostHog `xp_earned`.

import type { FastifyPluginAsync } from 'fastify';
import { and, eq } from 'drizzle-orm';
import {
  ExploreRequestSchema,
  type Achievement,
  type ExploreResponse,
  PROGRESS_PATHS,
  XP_RULES,
  calculateLevel,
  levelUpResult,
} from '@roamer/shared';
import { cacheDelete } from '../../cache.js';
import { countryDetailCacheAliases } from '../../services/cacheKeys.js';
import { db } from '../../db/client.js';
import { achievements } from '../../db/schema/achievements.js';
import { countries } from '../../db/schema/countries.js';
import { userAchievements } from '../../db/schema/userAchievements.js';
import { userProgress } from '../../db/schema/userProgress.js';
import { userProgressVisits } from '../../db/schema/userProgressVisits.js';
import { users } from '../../db/schema/users.js';
import { AppError } from '../../plugins/errorHandler.js';
import { validateBody } from '../../plugins/validateBody.js';
import {
  isCriteriaMet,
  type UserStatsSnapshot,
} from '../../services/achievementCheck.js';
import { buildCountryLookup } from '../../services/countryLookup.js';
import { tickStreak } from '../../services/streak.js';

const exploreRoute: FastifyPluginAsync = async (fastify) => {
  fastify.post(
    PROGRESS_PATHS.explore,
    { preHandler: fastify.authenticate },
    async (req, reply) => {
      const { countryId: rawId, completed: clientCompleted } = validateBody(
        req.body,
        ExploreRequestSchema,
      );
      const userId = req.user!.id;
      const now = new Date();

      const lookup = buildCountryLookup(rawId);
      if (!lookup) {
        throw new AppError('NOT_FOUND', `Country '${rawId}' not found.`);
      }

      const txOutcome = await db().transaction(async (tx) => {
        // 1. Resolve country.
        const countryRows = await tx
          .select()
          .from(countries)
          .where(and(lookup, eq(countries.isActive, true)))
          .limit(1);
        const country = countryRows[0];
        if (!country) {
          throw new AppError('NOT_FOUND', `Country '${rawId}' not found.`);
        }

        // 2. Load (or create) progress row.
        const existingRows = await tx
          .select()
          .from(userProgress)
          .where(
            and(eq(userProgress.userId, userId), eq(userProgress.countryId, country.id)),
          )
          .limit(1);
        const existing = existingRows[0];
        const isNewExploration = !existing;

        // 3. XP rules per `07-GAM §2`.
        let xpEarned = 0;
        if (isNewExploration) xpEarned += XP_RULES.exploreNewCountry;
        const completedTransition = Boolean(
          clientCompleted && !existing?.completed,
        );
        if (completedTransition) xpEarned += XP_RULES.completeCountryProfile;

        // 4. Upsert progress + visit log.
        let progressRow: typeof userProgress.$inferSelect;
        if (isNewExploration) {
          const [inserted] = await tx
            .insert(userProgress)
            .values({
              userId,
              countryId: country.id,
              firstExploredAt: now,
              lastVisitedAt: now,
              completed: Boolean(clientCompleted),
            })
            .returning();
          progressRow = inserted!;
        } else {
          const [updated] = await tx
            .update(userProgress)
            .set({
              lastVisitedAt: now,
              completed: existing.completed || Boolean(clientCompleted),
            })
            .where(eq(userProgress.id, existing.id))
            .returning();
          progressRow = updated!;
        }
        await tx.insert(userProgressVisits).values({
          userProgressId: progressRow.id,
          visitedAt: now,
        });

        // 5. Load + tick the user row (counters, streak, XP, level).
        const userRows = await tx
          .select()
          .from(users)
          .where(eq(users.id, userId))
          .limit(1);
        const user = userRows[0];
        if (!user) {
          throw new AppError('AUTH_REQUIRED', 'User no longer exists.');
        }

        const streak = tickStreak(user.streakLastDate, user.streakDays, now);

        const newContinents = isNewExploration
          ? Array.from(new Set([...user.continentsTouched, country.continent]))
          : user.continentsTouched;

        const newCountriesExplored =
          user.countriesExploredCount + (isNewExploration ? 1 : 0);

        const xpBefore = user.xpTotal;
        const xpAfter = xpBefore + xpEarned;

        // 6. Achievement evaluation against the *post-update* snapshot.
        const stats: UserStatsSnapshot = {
          countriesExplored: newCountriesExplored,
          challengesCompleted: user.challengesCompletedCount,
          perfectScores: user.perfectScoresCount,
          streakDays: streak.streakDays,
          continentsTouched: newContinents,
        };
        const candidateAchievements = (await tx
          .select()
          .from(achievements)) as Achievement[];
        const alreadyUnlocked = await tx
          .select({ achievementId: userAchievements.achievementId })
          .from(userAchievements)
          .where(eq(userAchievements.userId, userId));
        const alreadyUnlockedIds = new Set(
          alreadyUnlocked.map((r) => r.achievementId),
        );
        const newlyUnlocked = candidateAchievements.filter(
          (a) => !alreadyUnlockedIds.has(a.id) && isCriteriaMet(a, stats),
        );
        const achievementXp = newlyUnlocked.reduce((s, a) => s + a.xpReward, 0);

        // `onConflictDoNothing` makes the insert idempotent — two concurrent
        // /progress/explore calls that both trip the same threshold will
        // collide on the composite PK, but the conflict is harmless (the
        // unlock event is idempotent) so we swallow it rather than 500.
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
        const totalXpEarned = xpEarned + achievementXp;
        const { leveledUp, newLevel } = levelUpResult(xpBefore, finalXp);

        // 7. Persist user-row deltas.
        await tx
          .update(users)
          .set({
            xpTotal: finalXp,
            level: calculateLevel(finalXp),
            streakDays: streak.streakDays,
            streakLastDate: streak.streakLastDate,
            countriesExploredCount: newCountriesExplored,
            continentsTouched: newContinents,
          })
          .where(eq(users.id, userId));

        const response: ExploreResponse = {
          xpEarned: totalXpEarned,
          newXpTotal: finalXp,
          newLevel,
          leveledUp,
          streakUpdated: streak.ticked,
          currentStreak: streak.streakDays,
          unlockedAchievements: newlyUnlocked,
          progress: progressRow,
        };
        return { response, country };
      });

      // 8. Invalidate every per-user country-detail cache alias — the overlay
      // (`userProgress`) is now stale. `countryDetailCacheAliases` mirrors the
      // key shape used by `detail.ts` (single source of truth in cacheKeys.ts)
      // so a future format change can't leave invalidation behind.
      const { country } = txOutcome;
      await Promise.all(
        countryDetailCacheAliases(country, userId).map((k) => cacheDelete(k)),
      );

      return reply.code(200).send({ success: true, data: txOutcome.response });
    },
  );
};

export default exploreRoute;
