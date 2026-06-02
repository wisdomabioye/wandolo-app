// GET /achievements — list all V1 achievements with per-user unlock status
// and 0..100 progress. Per I-07.
//
// Cache 5 min/user; explore + challenge submit + journal save invalidate.

import type { FastifyPluginAsync } from 'fastify';
import { asc, eq } from 'drizzle-orm';
import {
  ACHIEVEMENTS_PATHS,
  type Achievement,
  type AchievementWithStatus,
  type AchievementsListResponse,
} from '@wandolo/shared';
import { CACHE_TTL, cacheGet, cacheSet } from '../../cache.js';
import { db } from '../../db/client.js';
import { achievements } from '../../db/schema/achievements.js';
import { userAchievements } from '../../db/schema/userAchievements.js';
import { AppError } from '../../plugins/errorHandler.js';
import { type UserStatsSnapshot } from '../../services/achievementCheck.js';
import { progressForCriteria } from '../../services/achievementProgress.js';
import { starStatsForUser } from '../../services/challengeStars.js';
import { achievementsListCacheKey } from '../../services/cacheKeys.js';
import { getLiveUser } from '../../services/userProgress.js';

const achievementsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get(
    ACHIEVEMENTS_PATHS.list,
    { preHandler: fastify.authenticate },
    async (req, reply) => {
      const userId = req.user!.id;
      const cacheK = achievementsListCacheKey(userId);
      const cached = await cacheGet<AchievementsListResponse>(cacheK);
      if (cached) {
        return reply.code(200).send({ success: true, data: cached });
      }

      const user = await getLiveUser(userId);
      if (!user) {
        throw new AppError('AUTH_REQUIRED', 'User no longer exists; re-authenticate');
      }

      const [allRows, unlockRows, starStats] = await Promise.all([
        db()
          .select()
          .from(achievements)
          .orderBy(asc(achievements.sortOrder), asc(achievements.tier)),
        db()
          .select()
          .from(userAchievements)
          .where(eq(userAchievements.userId, userId)),
        starStatsForUser(userId),
      ]);

      const unlockByAch = new Map(
        unlockRows.map((u) => [u.achievementId, u.unlockedAt]),
      );

      const stats: UserStatsSnapshot = {
        countriesExplored: user.countriesExploredCount,
        challengesCompleted: user.challengesCompletedCount,
        perfectScores: user.perfectScoresCount,
        streakDays: user.streakDays,
        continentsTouched: user.continentsTouched,
        totalStars: starStats.totalStars,
        countriesMastered: starStats.countriesMastered,
      };

      const items: AchievementWithStatus[] = (allRows as Achievement[]).map((a) => {
        const unlockedAt = unlockByAch.get(a.id) ?? null;
        const unlocked = unlockedAt !== null;
        return {
          ...a,
          unlocked,
          unlockedAt,
          progress: progressForCriteria(a, stats, unlocked),
        };
      });

      const response: AchievementsListResponse = { items };
      await cacheSet(cacheK, response, CACHE_TTL.achievementsList);
      return reply.code(200).send({ success: true, data: response });
    },
  );
};

export default achievementsRoutes;
