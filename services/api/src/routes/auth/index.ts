// Auth routes plugin. Registers /auth/anonymous, /auth/login,
// /auth/upgrade, /auth/me. Per C-04 + ADR-0002.
//
// Consumers must register the `authenticate` plugin BEFORE this plugin so
// `fastify.authenticate` is available for the /auth/upgrade + /auth/me
// preHandlers.

import type { FastifyPluginAsync } from 'fastify';
import anonymousRoute from './anonymous.js';
import loginRoute, { type LoginRouteOptions } from './login.js';
import upgradeRoute, { type UpgradeRouteOptions } from './upgrade.js';
import mergeRoute from './merge.js';
import meRoute from './me.js';

export type AuthRoutesOptions = LoginRouteOptions & UpgradeRouteOptions;

const authRoutes: FastifyPluginAsync<AuthRoutesOptions> = async (fastify, opts) => {
  await fastify.register(anonymousRoute);
  await fastify.register(loginRoute, opts);
  await fastify.register(upgradeRoute, opts);
  await fastify.register(mergeRoute);
  await fastify.register(meRoute);
};

export default authRoutes;
