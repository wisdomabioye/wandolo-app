// /countries routes plugin. Per F-02, F-03.

import type { FastifyPluginAsync } from 'fastify';
import listCountriesRoute from './list.js';
import detailCountryRoute from './detail.js';

const countriesRoutes: FastifyPluginAsync = async (fastify) => {
  await fastify.register(listCountriesRoute);
  await fastify.register(detailCountryRoute);
};

export default countriesRoutes;
