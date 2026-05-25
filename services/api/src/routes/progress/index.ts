// /progress routes plugin. Per F-04 + I-05 + K-01 + K-02.

import type { FastifyPluginAsync } from 'fastify';
import exploreRoute from './explore.js';
import journalRoutes from './journal.js';
import statsRoute from './stats.js';

const progressRoutes: FastifyPluginAsync = async (fastify) => {
  await fastify.register(exploreRoute);
  await fastify.register(statsRoute);
  await fastify.register(journalRoutes);
};

export default progressRoutes;
