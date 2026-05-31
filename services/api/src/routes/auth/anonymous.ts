// POST /auth/anonymous — per ADR-0002 §"Anonymous flow".
// Idempotent: re-POSTing the same deviceId returns the same user.

import type { FastifyPluginAsync } from 'fastify';
import { and, eq } from 'drizzle-orm';
import { AnonymousLoginRequestSchema, ANONYMOUS_PROVIDER, AUTH_PATHS } from '@wandolo/shared';
import { signWandoloToken } from '../../auth/wandoloJwt.js';
import { db } from '../../db/client.js';
import { users } from '../../db/schema/users.js';
import { AppError } from '../../plugins/errorHandler.js';
import { validateBody } from '../../plugins/validateBody.js';

const anonymousRoute: FastifyPluginAsync = async (fastify) => {
  fastify.post(AUTH_PATHS.anonymous, async (req, reply) => {
    const { deviceId } = validateBody(req.body, AnonymousLoginRequestSchema);
    const client = db();

    const existing = await client
      .select()
      .from(users)
      .where(
        and(eq(users.authProvider, ANONYMOUS_PROVIDER), eq(users.authProviderUid, deviceId)),
      )
      .limit(1);
    let row = existing[0];

    if (!row) {
      try {
        const [inserted] = await client
          .insert(users)
          .values({ authProvider: ANONYMOUS_PROVIDER, authProviderUid: deviceId })
          .returning();
        row = inserted!;
      } catch (err) {
        // Concurrent insert: another request beat us to the unique index.
        // Re-SELECT and use the now-existing row.
        const cause = (err as { cause?: { constraint_name?: string } }).cause;
        if (cause?.constraint_name === 'users_provider_uid_uniq') {
          const fallback = await client
            .select()
            .from(users)
            .where(
              and(
                eq(users.authProvider, ANONYMOUS_PROVIDER),
                eq(users.authProviderUid, deviceId),
              ),
            )
            .limit(1);
          row = fallback[0];
        } else {
          throw err;
        }
      }
    }

    if (!row) {
      // Unreachable under normal conditions — either the INSERT or the
      // fallback SELECT returns a row. Guard for the type system.
      throw new AppError('INTERNAL_ERROR', 'Anonymous user not created');
    }

    const token = signWandoloToken({
      id: row.id,
      email: row.email,
      authProvider: row.authProvider,
    });
    return reply.code(200).send({ success: true, data: { token, user: row } });
  });
};

export default anonymousRoute;
