// GET /auth/me — per ADR-0002 + C-04 spec. V1: returns { user } only.
// Stats (xp rank, etc.) land in J-* phase.

import type { FastifyPluginAsync } from 'fastify';
import { eq } from 'drizzle-orm';
import { AUTH_PATHS } from '@roamer/shared';
import { db } from '../../db/client.js';
import { users } from '../../db/schema/users.js';
import { AppError } from '../../plugins/errorHandler.js';

const meRoute: FastifyPluginAsync = async (fastify) => {
  fastify.get(AUTH_PATHS.me, { preHandler: fastify.authenticate }, async (req, reply) => {
    const id = req.user!.id;
    const rows = await db().select().from(users).where(eq(users.id, id)).limit(1);
    const row = rows[0];
    if (!row) {
      // Token verified but the user row is gone (deleted between token issuance
      // and /me call). Force re-auth.
      throw new AppError('AUTH_REQUIRED', 'User no longer exists; re-authenticate');
    }
    return reply.code(200).send({ success: true, data: { user: row } });
  });
};

export default meRoute;
