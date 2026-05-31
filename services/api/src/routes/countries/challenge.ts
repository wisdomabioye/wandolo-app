// GET /countries/:id/challenge — per H-01.
//
// Returns 5 challenge questions for a country, never including
// `correctIndex` (server-only). Selection rules:
//   - Pull all isActive questions for the country.
//   - Filter out IDs the user has seen in their last 10 attempts on this
//     country (no-repeat memory).
//   - Honor the 2/2/1 (easy/medium/hard) difficulty split, with fallback
//     to seen + cross-bucket rebalancing if the unseen pool is short.
//   - Cache the served IDs in Redis (`challenge:active:{userId}:{countryId}`,
//     5 min TTL) so H-02 can verify the submission against the served set.

import type { FastifyPluginAsync } from 'fastify';
import { and, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import {
  CHALLENGE_PATHS,
  CHALLENGE_TIME_LIMIT_SECONDS,
  type ChallengeQuestionPublic,
  type ChallengeResponse,
} from '@wandolo/shared';
import { cacheSet } from '../../cache.js';
import { db } from '../../db/client.js';
import { challengeQuestions } from '../../db/schema/challengeQuestions.js';
import { challengeResults } from '../../db/schema/challengeResults.js';
import { countries } from '../../db/schema/countries.js';
import { AppError } from '../../plugins/errorHandler.js';
import { validateParams } from '../../plugins/validateBody.js';
import {
  challengeActiveCacheKey,
  CHALLENGE_ACTIVE_TTL_SECONDS,
} from '../../services/cacheKeys.js';
import { pickChallengeQuestions } from '../../services/challengePicker.js';
import { buildCountryLookup } from '../../services/countryLookup.js';

const ChallengeParamsSchema = z.object({
  id: z.string().min(2).max(36),
});

/** History depth aggregated for the no-repeat filter. */
const HISTORY_DEPTH = 10;

const challengeRoute: FastifyPluginAsync = async (fastify) => {
  fastify.get(
    CHALLENGE_PATHS.get,
    { preHandler: fastify.authenticate },
    async (req, reply) => {
      const { id } = validateParams(req.params, ChallengeParamsSchema);
      const userId = req.user!.id;

      const lookup = buildCountryLookup(id);
      if (!lookup) {
        throw new AppError('NOT_FOUND', `Country '${id}' not found.`);
      }
      const countryRow = (
        await db()
          .select({ id: countries.id, name: countries.name })
          .from(countries)
          .where(and(lookup, eq(countries.isActive, true)))
          .limit(1)
      )[0];
      if (!countryRow) {
        throw new AppError('NOT_FOUND', `Country '${id}' not found.`);
      }

      const [activeRows, historyRows] = await Promise.all([
        db()
          .select()
          .from(challengeQuestions)
          .where(
            and(
              eq(challengeQuestions.countryId, countryRow.id),
              eq(challengeQuestions.isActive, true),
            ),
          ),
        db()
          .select({ ids: challengeResults.questionIdsSeen })
          .from(challengeResults)
          .where(
            and(
              eq(challengeResults.userId, userId),
              eq(challengeResults.countryId, countryRow.id),
            ),
          )
          .orderBy(desc(challengeResults.completedAt))
          .limit(HISTORY_DEPTH),
      ]);

      const recentlySeen = new Set<string>();
      for (const row of historyRows) {
        for (const id of row.ids) recentlySeen.add(id);
      }

      const picked = pickChallengeQuestions(activeRows, recentlySeen);
      if (!picked) {
        throw new AppError(
          'NOT_FOUND',
          'No challenge available for this country yet.',
        );
      }

      // Cache the served IDs for H-02 anti-cheat verification.
      await cacheSet(
        challengeActiveCacheKey(userId, countryRow.id),
        picked.map((q) => q.id),
        CHALLENGE_ACTIVE_TTL_SECONDS,
      );

      const publicQuestions: ChallengeQuestionPublic[] = picked.map((q) => ({
        id: q.id,
        countryId: q.countryId,
        slug: q.slug,
        type: q.type,
        difficulty: q.difficulty,
        question: q.question,
        options: q.options,
        imageUrl: q.imageUrl,
        explanation: q.explanation,
      }));

      const response: ChallengeResponse = {
        countryId: countryRow.id,
        countryName: countryRow.name,
        questions: publicQuestions,
        timeLimit: CHALLENGE_TIME_LIMIT_SECONDS,
      };
      return reply.code(200).send({ success: true, data: response });
    },
  );
};

export default challengeRoute;
