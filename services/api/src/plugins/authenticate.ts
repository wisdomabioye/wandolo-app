// Fastify auth plugin. Per ADR-0002 + C-03 spec, refined in F-14.
//
// Provides:
//   - A global `onRequest` hook that decodes the Wandolo JWT (when present
//     and valid) and decorates `req.user` BEFORE any per-route preHandlers
//     fire. Cross-cutting concerns (rate-limit, audit logging) can then
//     read `req.user` regardless of where they sit in the lifecycle.
//   - `authenticate`         — REQUIRED token preHandler. 401 envelope on
//     missing or invalid token; 401 AUTH_EXPIRED on expired token.
//   - `authenticateOptional` — no-op preHandler retained for routes that
//     opt in to the "auth allowed but not required" contract explicitly.

import type {
  FastifyPluginAsync,
  FastifyReply,
  FastifyRequest,
  preHandlerHookHandler,
} from 'fastify';
import fp from 'fastify-plugin';
import { ERROR_CODES, HTTP_STATUS_FOR_ERROR } from '@wandolo/shared';
import { verifyWandoloToken, type WandoloJwtPayload } from '../auth/wandoloJwt.js';

const BEARER_PREFIX = 'Bearer ';

/** Token payload as surfaced on `req.user` — JWT payload plus the issued-at
 *  claim so freshness-gated routes (F-13 DELETE /users/me) can check it. */
export type AuthedUser = WandoloJwtPayload & {
  /** Seconds since epoch — `iat` from the JWT. */
  iat: number;
};

declare module 'fastify' {
  interface FastifyRequest {
    /** Populated by the global onRequest hook when a valid bearer token is present. */
    user?: AuthedUser;
  }
  interface FastifyInstance {
    authenticate: preHandlerHookHandler;
    authenticateOptional: preHandlerHookHandler;
  }
}

function extractBearer(authHeader: string | undefined): string | null {
  if (!authHeader || !authHeader.startsWith(BEARER_PREFIX)) return null;
  const token = authHeader.slice(BEARER_PREFIX.length).trim();
  return token === '' ? null : token;
}

function sendAuthError(
  reply: FastifyReply,
  code: typeof ERROR_CODES[number],
  message: string,
): FastifyReply {
  return reply.code(HTTP_STATUS_FOR_ERROR[code]).send({
    success: false,
    error: { code, message },
  });
}

/** Best-effort JWT decode for the global onRequest hook. Sets `req.user`
 *  when valid; never throws / never replies. Lets downstream hooks +
 *  per-route preHandlers see `req.user` without re-decoding. */
async function decodeOnRequest(req: FastifyRequest): Promise<void> {
  const token = extractBearer(req.headers.authorization);
  if (!token) return;
  const result = verifyWandoloToken(token);
  if (!result.ok) return;
  req.user = {
    id: result.payload.id,
    email: result.payload.email,
    authProvider: result.payload.authProvider,
    iat: result.payload.iat,
  };
}

/**
 * Required-auth preHandler. If the global hook decoded a user, accept.
 * Otherwise re-verify the bearer so we can distinguish expired vs missing
 * for the envelope response.
 */
async function requireAuth(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  if (req.user) return;
  const token = extractBearer(req.headers.authorization);
  if (!token) {
    sendAuthError(reply, 'AUTH_REQUIRED', 'Authorization header missing or malformed');
    return;
  }
  const result = verifyWandoloToken(token);
  if (result.ok) {
    // Shouldn't happen — the onRequest hook would have populated. Set
    // defensively so the route handler sees a user either way.
    req.user = {
      id: result.payload.id,
      email: result.payload.email,
      authProvider: result.payload.authProvider,
      iat: result.payload.iat,
    };
    return;
  }
  if (result.reason === 'expired') {
    sendAuthError(reply, 'AUTH_EXPIRED', 'Token has expired; re-authenticate');
  } else {
    sendAuthError(reply, 'AUTH_REQUIRED', 'Invalid token');
  }
}

/** Optional-auth preHandler. No-op — global hook already populated `req.user`
 *  when possible. Kept so routes can express intent explicitly. */
async function optionalAuth(): Promise<void> {
  return;
}

const authenticatePlugin: FastifyPluginAsync = async (fastify) => {
  fastify.addHook('onRequest', decodeOnRequest);
  fastify.decorate('authenticate', requireAuth);
  fastify.decorate('authenticateOptional', optionalAuth);
};

export default fp(authenticatePlugin, {
  name: 'authenticate',
});

// Test-only exports — let unit tests probe the inner helpers without
// spinning up a full Fastify app.
export {
  extractBearer as _extractBearer,
  requireAuth as _requireAuth,
  optionalAuth as _optionalAuth,
  decodeOnRequest as _decodeOnRequest,
};
