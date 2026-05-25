// /users routes plugin. Per F-13.

import type { FastifyPluginAsync } from 'fastify';
import usersMeRoutes from './me.js';

const usersRoutes: FastifyPluginAsync = async (fastify) => {
  await fastify.register(usersMeRoutes);
};

export default usersRoutes;
