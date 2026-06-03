// /friends plugin (Phase V social). All routes require an authenticated user.
//
//   GET    /friends                       → friends + incoming + outgoing
//   POST   /friends/requests              → send a request by username
//   POST   /friends/requests/:id/respond  → accept / decline (addressee only)
//   DELETE /friends/:id                   → cancel (requester) or unfriend

import type { FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import {
  FRIENDS_PATHS,
  RespondFriendRequestSchema,
  SendFriendRequestSchema,
} from '@wandolo/shared';
import { db } from '../../db/client.js';
import { validateBody, validateParams } from '../../plugins/validateBody.js';
import {
  getFriendsData,
  removeFriendship,
  respondToRequest,
  sendFriendRequest,
} from '../../services/friends.js';

const IdParamsSchema = z.object({ id: z.string().uuid() });

const friendsRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.get(FRIENDS_PATHS.list, { preHandler: fastify.authenticate }, async (req, reply) => {
    const data = await getFriendsData(db(), req.user!.id);
    return reply.code(200).send({ success: true, data });
  });

  fastify.post(FRIENDS_PATHS.requests, { preHandler: fastify.authenticate }, async (req, reply) => {
    const { username } = validateBody(req.body, SendFriendRequestSchema);
    const data = await sendFriendRequest(db(), req.user!.id, username);
    return reply.code(201).send({ success: true, data });
  });

  fastify.post(FRIENDS_PATHS.respond, { preHandler: fastify.authenticate }, async (req, reply) => {
    const { id } = validateParams(req.params, IdParamsSchema);
    const { action } = validateBody(req.body, RespondFriendRequestSchema);
    await respondToRequest(db(), req.user!.id, id, action);
    return reply.code(200).send({ success: true, data: { ok: true } });
  });

  fastify.delete(FRIENDS_PATHS.remove, { preHandler: fastify.authenticate }, async (req, reply) => {
    const { id } = validateParams(req.params, IdParamsSchema);
    await removeFriendship(db(), req.user!.id, id);
    return reply.code(200).send({ success: true, data: { ok: true } });
  });
};

export default friendsRoutes;
