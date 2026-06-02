// /leaderboard plugin. GET only — top-N + caller rank per scope.
// Per J-02.

import type { FastifyPluginAsync } from 'fastify';
import { inArray } from 'drizzle-orm';
import {
  LEADERBOARD_PATHS,
  type LeaderboardEntry,
  type LeaderboardListResponse,
  LeaderboardListQuerySchema,
} from '@wandolo/shared';
import { db } from '../../db/client.js';
import { users } from '../../db/schema/users.js';
import { validateQuery } from '../../plugins/validateBody.js';
import { rankFor, topN } from '../../services/leaderboard.js';

const leaderboardRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get(
    LEADERBOARD_PATHS.list,
    { preHandler: fastify.authenticate },
    async (req, reply) => {
      const { scope, limit } = validateQuery(req.query, LeaderboardListQuerySchema);
      const ranked = await topN(scope, limit);
      const userIds = ranked.map((r) => r.userId);
      const rows = userIds.length > 0
        ? await db()
            .select({ id: users.id, displayName: users.displayName, deletedAt: users.deletedAt })
            .from(users)
            .where(inArray(users.id, userIds))
        : [];
      // Only LIVE users appear: soft-deleted (deletedAt set) and absent/hard-
      // deleted accounts are dropped, in case a best-effort Redis removal on
      // DELETE /users/me ever failed (defense-in-depth — the rank is Redis-driven).
      const liveById = new Map(rows.filter((r) => r.deletedAt === null).map((r) => [r.id, r]));
      const entries: LeaderboardEntry[] = ranked
        .filter((r) => liveById.has(r.userId))
        .map((r, i) => ({
          rank: i + 1,
          userId: r.userId,
          // Fall back to a stable, anonymous-friendly handle if no display
          // name was ever set. `Explorer #abcd1234` keeps the board readable
          // without leaking email/id surface area.
          displayName: liveById.get(r.userId)!.displayName?.trim() || `Explorer #${r.userId.slice(0, 8)}`,
          xpTotal: r.xpTotal,
        }));

      const userId = req.user!.id;
      const callerRank = await rankFor(scope, userId);
      const response: LeaderboardListResponse = {
        scope,
        entries,
        caller: callerRank,
      };
      return reply.code(200).send({ success: true, data: response });
    },
  );
};

export default leaderboardRoutes;
