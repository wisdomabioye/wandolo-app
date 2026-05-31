// POST /auth/login — per ADR-0002 §"Direct sign-in flow".
// OAuth find-or-create: verify ID token, look up by (provider, providerUid),
// create if missing, return JWT.

import type { FastifyPluginAsync } from 'fastify';
import { and, eq } from 'drizzle-orm';
import { OAuthLoginRequestSchema, AUTH_PATHS } from '@wandolo/shared';
import { signWandoloToken } from '../../auth/wandoloJwt.js';
import { db } from '../../db/client.js';
import { users } from '../../db/schema/users.js';
import { AppError } from '../../plugins/errorHandler.js';
import { validateBody } from '../../plugins/validateBody.js';
import { verifyOAuthIdToken, type VerifyDeps } from './verifyOAuthIdToken.js';

/** Test seam — production passes nothing, tests pass stubs. */
export interface LoginRouteOptions {
  verifyDeps?: VerifyDeps;
}

const loginRoute: FastifyPluginAsync<LoginRouteOptions> = async (fastify, opts) => {
  fastify.post(AUTH_PATHS.login, async (req, reply) => {
    const { provider, idToken } = validateBody(req.body, OAuthLoginRequestSchema);

    let identity;
    try {
      identity = await verifyOAuthIdToken(provider, idToken, opts.verifyDeps);
    } catch (err) {
      throw new AppError(
        'AUTH_REQUIRED',
        `Invalid ${provider} ID token: ${err instanceof Error ? err.message : String(err)}`,
      );
    }

    const client = db();
    const existing = await client
      .select()
      .from(users)
      .where(and(eq(users.authProvider, provider), eq(users.authProviderUid, identity.providerUid)))
      .limit(1);

    let row = existing[0];
    if (!row) {
      const [inserted] = await client
        .insert(users)
        .values({
          authProvider: provider,
          authProviderUid: identity.providerUid,
          email: identity.email,
          displayName: identity.displayName,
          avatarUrl: identity.avatarUrl,
        })
        .returning();
      row = inserted!;
    }
    // Existing row: don't overwrite name/avatar — user may have customized.

    const token = signWandoloToken({
      id: row.id,
      email: row.email,
      authProvider: row.authProvider,
    });
    return reply.code(200).send({ success: true, data: { token, user: row } });
  });
};

export default loginRoute;
