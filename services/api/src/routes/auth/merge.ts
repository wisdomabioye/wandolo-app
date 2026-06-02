// POST /auth/merge — fold an abandoned anonymous session's progress into the
// signed-in account. Called by the mobile `linkOrLogin` ACCOUNT_ALREADY_LINKED
// fallback (anon → existing OAuth account), which otherwise orphaned the anon
// progress and re-awarded XP on revisit.
//
// Auth: the Bearer token authenticates the TARGET (the real account). The body
// carries the anonymous JWT whose owner is the merge SOURCE. We re-verify that
// token here (don't trust a client-asserted id) and require it to be anonymous.

import type { FastifyPluginAsync } from 'fastify';
import { AUTH_PATHS, ANONYMOUS_PROVIDER, MergeRequestSchema } from '@wandolo/shared';
import { verifyWandoloToken } from '../../auth/wandoloJwt.js';
import { AppError } from '../../plugins/errorHandler.js';
import { validateBody } from '../../plugins/validateBody.js';
import { mergeAnonymousInto } from '../../services/accountMerge.js';

const mergeRoute: FastifyPluginAsync = async (fastify) => {
  fastify.post(AUTH_PATHS.merge, { preHandler: fastify.authenticate }, async (req, reply) => {
    const target = req.user!;
    const { anonymousToken } = validateBody(req.body, MergeRequestSchema);

    const decoded = verifyWandoloToken(anonymousToken);
    if (!decoded.ok) {
      throw new AppError('AUTH_REQUIRED', 'The anonymous token is invalid or expired.');
    }
    const source = decoded.payload;
    if (source.authProvider !== ANONYMOUS_PROVIDER) {
      throw new AppError('VALIDATION_ERROR', 'The merge source must be an anonymous session.');
    }
    if (source.id === target.id) {
      throw new AppError('VALIDATION_ERROR', 'Source and target are the same account.');
    }

    const { targetUser } = await mergeAnonymousInto({ sourceId: source.id, targetId: target.id });
    return reply.code(200).send({ success: true, data: { user: targetUser } });
  });
};

export default mergeRoute;
