// F-14 — Tier-aware rate-limit plugin.
//
// Wraps `@fastify/rate-limit` with a single global registration that
// dispatches per-route caps via the `max` + `timeWindow` callbacks.
//
// Key strategy:
//   - Authenticated → user id (so two devices on the same WiFi share a budget,
//     matching the "per user" intent for authenticated endpoints).
//   - Anonymous     → client IP (best available identifier; abuse caught by
//     the same key).
//
// Backing store: `@fastify/rate-limit` uses an in-memory store by default.
// When a Redis singleton is available we hand it in so the limit survives
// horizontal scaling. Tests skip Redis (no env) and exercise the in-memory
// path, which is still per-process correct.

import type { FastifyPluginAsync, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import rateLimit from '@fastify/rate-limit';
import { redis } from '../db/client.js';
import { limitFor, tierFor } from '../services/rateLimits.js';
import { AppError } from './errorHandler.js';

function keyFor(req: FastifyRequest): string {
  const userId = req.user?.id;
  if (userId) return `u:${userId}`;
  // Fastify resolves `req.ip` from X-Forwarded-For (trustProxy) or the socket.
  return `ip:${req.ip}`;
}

function routeUrl(req: FastifyRequest): string {
  // `routeOptions.url` is the registered URL with `:param` placeholders intact
  // — exactly what `RATE_LIMITS` keys by.
  return req.routeOptions?.url ?? req.url;
}

/** Resolve Redis only if the env wired it. Returns undefined → plugin uses
 *  the in-memory store (fine for dev/test). */
function maybeRedis(): unknown {
  if (!process.env.REDIS_URL) return undefined;
  try {
    return redis();
  } catch {
    return undefined;
  }
}

const rateLimitPlugin: FastifyPluginAsync = async (fastify) => {
  await fastify.register(rateLimit, {
    // Run as `preHandler` so the `authenticate` preHandler has already
    // populated `req.user`. The default `onRequest` hook runs BEFORE
    // preHandlers, which would see every caller as anon.
    hook: 'preHandler',
    // Per-request resolution of cap + window via callbacks. `@fastify/rate-limit`
    // calls these once per request (cached for the route).
    max: (req) => {
      const tier = tierFor(req.user?.authProvider);
      const { max } = limitFor(req.method, routeUrl(req), tier);
      // `max: 0` always 429s. Use this sparingly — `authenticate` ACCEPTS
      // anonymous JWTs (`authProvider: 'anonymous'`), so an anon-tier 0
      // rejects real anon users, not just no-token callers. Reserve `0` for
      // routes that should NEVER serve anonymous users by business rule
      // (e.g. DELETE /users/me — anon delete is meaningless). The 429 is a
      // conservative posture; the UI should ideally hide such actions for
      // anonymous users instead of letting the rate-limit speak for it.
      return max;
    },
    timeWindow: (req) => {
      const tier = tierFor(req.user?.authProvider);
      const { windowMs } = limitFor(req.method, routeUrl(req), tier);
      return windowMs;
    },
    keyGenerator: (req) => keyFor(req),
    redis: maybeRedis(),
    // The plugin THROWS what this returns; throwing an `AppError` routes
    // through our existing error handler so the response uses the standard
    // `{ success, error }` envelope. `Retry-After` is set by the plugin
    // before throwing, so the header survives on the reply.
    errorResponseBuilder: (_req, ctx) =>
      new AppError('RATE_LIMITED', `Too many requests. Retry in ${ctx.after}.`),
    // Don't kill the whole app if a header is missing or the store errors.
    skipOnError: true,
  });
};

export default fp(rateLimitPlugin, { name: 'rate-limit' });
