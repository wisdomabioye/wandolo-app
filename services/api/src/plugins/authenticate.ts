// Fastify auth plugin. Per ADR-0002 + C-03 spec.
//
// Provides two preHandlers:
//   - `authenticate`         — REQUIRED token. 401 envelope on missing/invalid.
//   - `authenticateOptional` — token consumed if present, no error if absent.
//                              Used by routes that allow anonymous-bootstrap.
//
// Both decorate `request.user` with the verified Roamer JWT payload (NOT the
// full DB user row — fetching that is the route handler's job when it
// needs more than the token claims).

import type { FastifyPluginAsync, FastifyReply, FastifyRequest, preHandlerHookHandler } from 'fastify';
import fp from 'fastify-plugin';
import { ERROR_CODES, HTTP_STATUS_FOR_ERROR } from '@roamer/shared';
import { verifyRoamerToken, type RoamerJwtPayload } from '../auth/roamerJwt.js';

const BEARER_PREFIX = 'Bearer ';

declare module 'fastify' {
  interface FastifyRequest {
    /** Populated by `authenticate` (required) or `authenticateOptional` (best-effort). */
    user?: RoamerJwtPayload;
  }
  interface FastifyInstance {
    authenticate: preHandlerHookHandler;
    authenticateOptional: preHandlerHookHandler;
  }
}

/** Pull the bearer token from an Authorization header. Returns null if absent or malformed. */
function extractBearer(authHeader: string | undefined): string | null {
  if (!authHeader || !authHeader.startsWith(BEARER_PREFIX)) return null;
  const token = authHeader.slice(BEARER_PREFIX.length).trim();
  return token === '' ? null : token;
}

/** Build a `{ success: false, error }` envelope reply matching @roamer/shared's shape. */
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

/**
 * Required-auth preHandler. Returns AUTH_REQUIRED on missing/invalid token,
 * AUTH_EXPIRED on expired token. Decorates `request.user` with the JWT payload.
 */
async function requireAuth(req: FastifyRequest, reply: FastifyReply): Promise<void> {
  const token = extractBearer(req.headers.authorization);
  if (!token) {
    sendAuthError(reply, 'AUTH_REQUIRED', 'Authorization header missing or malformed');
    return;
  }
  const result = verifyRoamerToken(token);
  if (!result.ok) {
    if (result.reason === 'expired') {
      sendAuthError(reply, 'AUTH_EXPIRED', 'Token has expired; re-authenticate');
    } else {
      sendAuthError(reply, 'AUTH_REQUIRED', 'Invalid token');
    }
    return;
  }
  req.user = {
    id: result.payload.id,
    email: result.payload.email,
    authProvider: result.payload.authProvider,
  };
}

/**
 * Optional-auth preHandler. If a token is present and valid, populates
 * `request.user`. Missing / invalid tokens are silently ignored (no error).
 * Used by routes that bootstrap anonymous users.
 */
async function optionalAuth(req: FastifyRequest): Promise<void> {
  const token = extractBearer(req.headers.authorization);
  if (!token) return;
  const result = verifyRoamerToken(token);
  if (!result.ok) return;
  req.user = {
    id: result.payload.id,
    email: result.payload.email,
    authProvider: result.payload.authProvider,
  };
}

const authenticatePlugin: FastifyPluginAsync = async (fastify) => {
  fastify.decorate('authenticate', requireAuth);
  fastify.decorate('authenticateOptional', optionalAuth);
};

export default fp(authenticatePlugin, {
  name: 'authenticate',
});

// Test-only exports — let unit tests probe the inner helpers without
// spinning up a full Fastify app.
export { extractBearer as _extractBearer, requireAuth as _requireAuth, optionalAuth as _optionalAuth };
