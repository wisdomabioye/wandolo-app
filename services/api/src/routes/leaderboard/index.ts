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
import {
  friendsLeaderboard,
  rankFor,
  resolveDisplayName,
  type ScopedLeaderboard,
  topN,
} from '../../services/leaderboard.js';

/** Global board: top-N from Redis, names resolved + live-filtered from Postgres. */
async function globalLeaderboard(userId: string, limit: number): Promise<ScopedLeaderboard> {
  const ranked = await topN('global', limit);
  const userIds = ranked.map((r) => r.userId);
  const rows =
    userIds.length > 0
      ? await db()
          .select({ id: users.id, displayName: users.displayName, deletedAt: users.deletedAt })
          .from(users)
          .where(inArray(users.id, userIds))
      : [];
  // Only LIVE users appear: soft-deleted and absent/hard-deleted accounts are
  // dropped, in case a best-effort Redis removal on DELETE /users/me ever failed
  // (defense-in-depth — the rank is Redis-driven).
  const liveById = new Map(rows.filter((r) => r.deletedAt === null).map((r) => [r.id, r]));
  const entries: LeaderboardEntry[] = ranked
    .filter((r) => liveById.has(r.userId))
    .map((r, i) => ({
      rank: i + 1,
      userId: r.userId,
      displayName: resolveDisplayName(r.userId, liveById.get(r.userId)!.displayName),
      xpTotal: r.xpTotal,
    }));
  return { entries, caller: await rankFor('global', userId) };
}

const leaderboardRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get(
    LEADERBOARD_PATHS.list,
    { preHandler: fastify.authenticate },
    async (req, reply) => {
      const { scope, limit } = validateQuery(req.query, LeaderboardListQuerySchema);
      const userId = req.user!.id;
      const { entries, caller } =
        scope === 'friends'
          ? await friendsLeaderboard(db(), userId, limit)
          : await globalLeaderboard(userId, limit);

      const response: LeaderboardListResponse = { scope, entries, caller };
      return reply.code(200).send({ success: true, data: response });
    },
  );
};

export default leaderboardRoutes;
