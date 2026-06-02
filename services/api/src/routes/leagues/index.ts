// /leagues plugin. GET /leagues/me → the caller's weekly cohort standings.
// Gamification deepening (Duolingo-style leagues). Anonymous callers get
// `data: null` (not placed in a league).

import type { FastifyPluginAsync } from 'fastify';
import { LEAGUES_PATHS } from '@wandolo/shared';
import { getMyLeague } from '../../services/leagues.js';

const leaguesRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get(LEAGUES_PATHS.me, { preHandler: fastify.authenticate }, async (req, reply) => {
    const data = await getMyLeague(req.user!.id, req.user!.authProvider);
    return reply.code(200).send({ success: true, data });
  });
};

export default leaguesRoutes;
