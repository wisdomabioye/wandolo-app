// /weekly-challenge plugin (Phase W). Auth required.
//   GET  /weekly-challenge          → this week's questions + your result (if done)
//   POST /weekly-challenge/submit   → score once per week; feeds leagues + leaderboard

import type { FastifyPluginAsync } from 'fastify';
import { WEEKLY_CHALLENGE_PATHS, WeeklyChallengeSubmitRequestSchema } from '@wandolo/shared';
import { db } from '../../db/client.js';
import { validateBody } from '../../plugins/validateBody.js';
import { logXpAward } from '../../services/forensicLog.js';
import { recordXpForLeaderboard } from '../../services/leaderboard.js';
import { recordLeagueXp } from '../../services/leagues.js';
import { getWeeklyChallenge, submitWeeklyChallenge } from '../../services/weeklyChallenge.js';

const weeklyChallengeRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get(
    WEEKLY_CHALLENGE_PATHS.current,
    { preHandler: fastify.authenticate },
    async (req, reply) => {
      const data = await getWeeklyChallenge(db(), req.user!.id);
      return reply.code(200).send({ success: true, data });
    },
  );

  fastify.post(
    WEEKLY_CHALLENGE_PATHS.submit,
    { preHandler: fastify.authenticate },
    async (req, reply) => {
      const body = validateBody(req.body, WeeklyChallengeSubmitRequestSchema);
      const { response, xpDelta } = await submitWeeklyChallenge(db(), req.user!.id, body.answers);
      logXpAward(req.log, {
        userId: req.user!.id,
        source: 'weekly_challenge',
        amount: xpDelta,
        newTotal: response.newXpTotal,
      });
      // Best-effort: weekly XP feeds the live leaderboard + the league ladder.
      await Promise.all([
        recordLeagueXp({ userId: req.user!.id, xpDelta, authProvider: req.user!.authProvider }),
        recordXpForLeaderboard({
          userId: req.user!.id,
          xpTotal: response.newXpTotal,
          authProvider: req.user!.authProvider,
        }),
      ]);
      return reply.code(200).send({ success: true, data: response });
    },
  );
};

export default weeklyChallengeRoutes;
