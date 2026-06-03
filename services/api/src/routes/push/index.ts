// /push plugin (Phase T). Auth required.
//   POST   /push/tokens  → register/refresh this device's Expo token
//   DELETE /push/tokens  → remove it (sign-out)

import type { FastifyPluginAsync } from 'fastify';
import {
  PUSH_PATHS,
  RegisterPushTokenRequestSchema,
  RemovePushTokenRequestSchema,
} from '@wandolo/shared';
import { db } from '../../db/client.js';
import { validateBody } from '../../plugins/validateBody.js';
import { registerDeviceToken, removeDeviceToken } from '../../services/push.js';

const pushRoutes: FastifyPluginAsync = async (fastify) => {
  fastify.post(PUSH_PATHS.tokens, { preHandler: fastify.authenticate }, async (req, reply) => {
    const { token, platform } = validateBody(req.body, RegisterPushTokenRequestSchema);
    await registerDeviceToken(db(), req.user!.id, token, platform);
    return reply.code(200).send({ success: true, data: { ok: true } });
  });

  fastify.delete(PUSH_PATHS.tokens, { preHandler: fastify.authenticate }, async (req, reply) => {
    const { token } = validateBody(req.body, RemovePushTokenRequestSchema);
    await removeDeviceToken(db(), req.user!.id, token);
    return reply.code(200).send({ success: true, data: { ok: true } });
  });
};

export default pushRoutes;
