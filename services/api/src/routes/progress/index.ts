// /progress routes plugin. Per F-04 (+ K-01 journal lands here later).

import type { FastifyPluginAsync } from 'fastify';
import exploreRoute from './explore.js';

const progressRoutes: FastifyPluginAsync = async (fastify) => {
  await fastify.register(exploreRoute);
};

export default progressRoutes;
