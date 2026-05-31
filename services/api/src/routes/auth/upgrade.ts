// PATCH /auth/upgrade — per ADR-0002 §"Upgrade flow".
//
// Requires an authenticated request (anonymous or already-OAuth user).
// Verifies the new OAuth ID token, then either:
//   - Updates the current row in place if the OAuth identity isn't already linked
//     to another user → returns fresh JWT reflecting the new provider.
//   - Returns ACCOUNT_ALREADY_LINKED (409) if the OAuth sub is on another user.

import type { FastifyPluginAsync } from 'fastify';
import { and, eq, ne } from 'drizzle-orm';
import { UpgradeRequestSchema, AUTH_PATHS } from '@wandolo/shared';
import { signWandoloToken } from '../../auth/wandoloJwt.js';
import { db } from '../../db/client.js';
import { users } from '../../db/schema/users.js';
import { AppError } from '../../plugins/errorHandler.js';
import { validateBody } from '../../plugins/validateBody.js';
import { verifyOAuthIdToken, type VerifyDeps } from './verifyOAuthIdToken.js';

export interface UpgradeRouteOptions {
  verifyDeps?: VerifyDeps;
}

const upgradeRoute: FastifyPluginAsync<UpgradeRouteOptions> = async (fastify, opts) => {
  fastify.patch(AUTH_PATHS.upgrade, { preHandler: fastify.authenticate }, async (req, reply) => {
    const currentUser = req.user!;
    const { provider, idToken, fullName } = validateBody(req.body, UpgradeRequestSchema);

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

    // Conflict check: is this OAuth identity already on a DIFFERENT user row?
    const conflict = await client
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          eq(users.authProvider, provider),
          eq(users.authProviderUid, identity.providerUid),
          ne(users.id, currentUser.id),
        ),
      )
      .limit(1);
    if (conflict.length > 0) {
      throw new AppError(
        'ACCOUNT_ALREADY_LINKED',
        `This ${provider} account is already linked to another Wandolo user. Sign in instead.`,
      );
    }

    // Build update payload. Apple's first-time `fullName` takes priority over
    // the (null) Apple identity name. For Google, `identity.displayName` is
    // already populated from the token.
    const newDisplayName = fullName ?? identity.displayName;

    const [updated] = await client
      .update(users)
      .set({
        authProvider: provider,
        authProviderUid: identity.providerUid,
        email: identity.email,
        ...(newDisplayName !== null ? { displayName: newDisplayName } : {}),
        ...(identity.avatarUrl !== null ? { avatarUrl: identity.avatarUrl } : {}),
      })
      .where(eq(users.id, currentUser.id))
      .returning();

    if (!updated) {
      throw new AppError('NOT_FOUND', 'Authenticated user not found');
    }

    const token = signWandoloToken({
      id: updated.id,
      email: updated.email,
      authProvider: updated.authProvider,
    });
    return reply.code(200).send({ success: true, data: { token, user: updated } });
  });
};

export default upgradeRoute;
