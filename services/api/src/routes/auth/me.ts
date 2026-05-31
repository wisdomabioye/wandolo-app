// GET /auth/me — per ADR-0002 + C-04 spec. V1: returns { user } only.
// Stats (xp rank, etc.) land in I-05 (`GET /progress/stats`).
//
// Funnels through `getLiveUser` so soft-deleted accounts (F-13) cannot
// authenticate.

import type { FastifyPluginAsync } from 'fastify';
import { AUTH_PATHS } from '@wandolo/shared';
import { AppError } from '../../plugins/errorHandler.js';
import { getLiveUser } from '../../services/userProgress.js';

const meRoute: FastifyPluginAsync = async (fastify) => {
  fastify.get(AUTH_PATHS.me, { preHandler: fastify.authenticate }, async (req, reply) => {
    const row = await getLiveUser(req.user!.id);
    if (!row) {
      // Token verified but the user row is gone (deleted between token issuance
      // and /me call). Force re-auth.
      throw new AppError('AUTH_REQUIRED', 'User no longer exists; re-authenticate');
    }
    return reply.code(200).send({ success: true, data: { user: row } });
  });
};

export default meRoute;
