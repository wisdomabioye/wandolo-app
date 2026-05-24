// /daily routes plugin. Per F-05.

import type { FastifyPluginAsync } from 'fastify';
import dailyRoute from './today.js';

const dailyRoutes: FastifyPluginAsync = async (fastify) => {
  await fastify.register(dailyRoute);
};

export default dailyRoutes;
