// GET /progress/challenge-results — recent challenge attempts for the
// Challenge tab home (H-00). Newest first, fixed size, 30s Redis cache.
//
// The feed is intentionally NOT caller-paginated: it backs a small "Recent
// Results" list, so a single per-user cache key keeps invalidation trivial
// (challenge submit deletes exactly one key). A future full-history screen
// gets its own paginated endpoint rather than overloading this one.

import type { FastifyPluginAsync } from 'fastify';
import { desc, eq } from 'drizzle-orm';
import {
  type ChallengeResultsResponse,
  PROGRESS_PATHS,
  RECENT_CHALLENGE_RESULTS_LIMIT,
} from '@wandolo/shared';
import { cacheGet, cacheSet } from '../../cache.js';
import { db } from '../../db/client.js';
import { challengeResults } from '../../db/schema/challengeResults.js';
import { countries } from '../../db/schema/countries.js';
import {
  RECENT_CHALLENGE_RESULTS_TTL_SECONDS,
  recentChallengeResultsCacheKey,
} from '../../services/cacheKeys.js';
import { toCountrySummary } from '../../services/countrySummary.js';

const challengeResultsRoute: FastifyPluginAsync = async (fastify) => {
  fastify.get(
    PROGRESS_PATHS.challengeResults,
    { preHandler: fastify.authenticate },
    async (req, reply) => {
      const userId = req.user!.id;
      const cacheK = recentChallengeResultsCacheKey(userId);

      const cached = await cacheGet<ChallengeResultsResponse>(cacheK);
      if (cached) {
        return reply.code(200).send({ success: true, data: cached });
      }

      const rows = await db()
        .select({ result: challengeResults, country: countries })
        .from(challengeResults)
        .innerJoin(countries, eq(countries.id, challengeResults.countryId))
        .where(eq(challengeResults.userId, userId))
        .orderBy(desc(challengeResults.completedAt))
        .limit(RECENT_CHALLENGE_RESULTS_LIMIT);

      const response: ChallengeResultsResponse = {
        results: rows.map((r) => ({
          id: r.result.id,
          country: toCountrySummary(r.country),
          score: r.result.score,
          totalQuestions: r.result.totalQuestions,
          timeSeconds: r.result.timeSeconds,
          xpEarned: r.result.xpEarned,
          completedAt: r.result.completedAt.toISOString(),
        })),
      };

      await cacheSet(cacheK, response, RECENT_CHALLENGE_RESULTS_TTL_SECONDS);
      return reply.code(200).send({ success: true, data: response });
    },
  );
};

export default challengeResultsRoute;
