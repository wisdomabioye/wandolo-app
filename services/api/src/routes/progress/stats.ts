// GET /progress/stats — per I-05. 60s Redis cache per user.

import type { FastifyPluginAsync } from 'fastify';
import { PROGRESS_PATHS, type ProgressStatsResponse } from '@wandolo/shared';
import { CACHE_TTL, cacheGet, cacheSet } from '../../cache.js';
import { progressStatsCacheKey } from '../../services/cacheKeys.js';
import { AppError } from '../../plugins/errorHandler.js';
import { buildProgressStats } from '../../services/progressStats.js';

const statsRoute: FastifyPluginAsync = async (fastify) => {
  fastify.get(
    PROGRESS_PATHS.stats,
    { preHandler: fastify.authenticate },
    async (req, reply) => {
      const userId = req.user!.id;
      const cacheK = progressStatsCacheKey(userId);
      const cached = await cacheGet<ProgressStatsResponse>(cacheK);
      if (cached) {
        return reply.code(200).send({ success: true, data: cached });
      }

      const stats = await buildProgressStats(userId);
      if (!stats) {
        throw new AppError('AUTH_REQUIRED', 'User no longer exists; re-authenticate');
      }

      await cacheSet(cacheK, stats, CACHE_TTL.progressStats);
      return reply.code(200).send({ success: true, data: stats });
    },
  );
};

export default statsRoute;
