// /countries routes plugin. Per F-02, F-03, H-01, H-02.

import type { FastifyPluginAsync } from 'fastify';
import listCountriesRoute from './list.js';
import detailCountryRoute from './detail.js';
import challengeRoute from './challenge.js';
import challengeSubmitRoute from './challenge-submit.js';

const countriesRoutes: FastifyPluginAsync = async (fastify) => {
  await fastify.register(listCountriesRoute);
  await fastify.register(detailCountryRoute);
  await fastify.register(challengeRoute);
  await fastify.register(challengeSubmitRoute);
};

export default countriesRoutes;
