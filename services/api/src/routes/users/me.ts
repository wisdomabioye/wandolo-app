// PATCH + DELETE /users/me. Per F-13.
//
// PATCH:
//   - Body: `{ displayName?, avatarUrl?, username? }`. At least one required.
//   - `displayName` + `username` are profanity-checked via `services/profanity`
//     (both are user-visible/public). A username collision on the partial-unique
//     index surfaces as a friendly VALIDATION_ERROR, not a 500.
//   - Returns the refreshed user row.
//
// DELETE:
//   - Requires a token issued in the last 5 minutes per `02-STACK §10` —
//     the mobile client must re-sign-in before calling. Cuts off
//     "stolen device" abuse via long-lived JWTs.
//   - Cascade: hard-deletes downstream rows (user_progress, visits,
//     user_achievements, challenge_results) inside a transaction, then
//     soft-deletes the user (`deletedAt = now`). Hard-deleting the user
//     row would lose audit trail; soft-delete keeps retention contracts.
//   - Appends to the `users_deletion_log` audit table (Q-07) inside the tx, then
//     removes the user from the leaderboard (best-effort, post-tx).

import type { FastifyPluginAsync } from 'fastify';
import { and, eq, inArray, isNull } from 'drizzle-orm';
import {
  DELETE_REAUTH_WINDOW_SECONDS,
  type DeleteUserMeResponse,
  EXPORT_REAUTH_WINDOW_SECONDS,
  type ExportResponse,
  USERS_PATHS,
  UpdateUserMeRequestSchema,
  type UserResponse,
} from '@wandolo/shared';
import { db } from '../../db/client.js';
import { isUniqueViolation } from '../../db/pgErrors.js';
import { achievements as achievementsTable } from '../../db/schema/achievements.js';
import { challengeResults } from '../../db/schema/challengeResults.js';
import { countries } from '../../db/schema/countries.js';
import { userAchievements } from '../../db/schema/userAchievements.js';
import { userProgress } from '../../db/schema/userProgress.js';
import { userProgressVisits } from '../../db/schema/userProgressVisits.js';
import { users } from '../../db/schema/users.js';
import { AppError } from '../../plugins/errorHandler.js';
import { validateBody } from '../../plugins/validateBody.js';
import { usersDeletionLog } from '../../db/schema/usersDeletionLog.js';
import { removeFromLeaderboard } from '../../services/leaderboard.js';
import { checkProfanity } from '../../services/profanity.js';
import { getLiveUser } from '../../services/userProgress.js';

/** Throws AUTH_REQUIRED when the token's `iat` is older than `windowSeconds`.
 *  Used by both DELETE /users/me (5 min) and GET /users/me/export (15 min). */
function requireRecentAuth(issuedAtSeconds: number, windowSeconds: number, action: string): void {
  const nowSeconds = Math.floor(Date.now() / 1000);
  if (nowSeconds - issuedAtSeconds > windowSeconds) {
    throw new AppError(
      'AUTH_REQUIRED',
      `${action} requires a recent sign-in. Please sign in again and retry.`,
    );
  }
}

const usersRoutes: FastifyPluginAsync = async (fastify) => {
  // ── PATCH /users/me ─────────────────────────────────────────────────────
  fastify.patch(
    USERS_PATHS.me,
    { preHandler: fastify.authenticate },
    async (req, reply) => {
      const userId = req.user!.id;
      const body = validateBody(req.body, UpdateUserMeRequestSchema);

      if (typeof body.displayName === 'string') {
        const profanity = checkProfanity(body.displayName);
        if (!profanity.clean) {
          throw new AppError(
            'VALIDATION_ERROR',
            profanity.reason ?? 'Display name is not allowed.',
            'displayName',
          );
        }
      }

      // Username is a public, discoverable handle (friend search + friends list),
      // so it gets the same profanity gate as the display name.
      if (typeof body.username === 'string' && !checkProfanity(body.username).clean) {
        throw new AppError(
          'VALIDATION_ERROR',
          'Username contains inappropriate language.',
          'username',
        );
      }

      // Build the patch — only present-and-defined keys go in so we don't
      // wipe columns the caller chose to leave alone.
      const patch: Partial<typeof users.$inferInsert> = {};
      if (body.displayName !== undefined) patch.displayName = body.displayName;
      if (body.avatarUrl !== undefined) patch.avatarUrl = body.avatarUrl;
      if (body.username !== undefined) patch.username = body.username;

      // Filter on `deletedAt IS NULL` so a concurrent soft-delete can't be
      // overwritten by a PATCH that already passed `authenticate`. If no row
      // matches, the user was deleted between token issuance and this call —
      // surface as AUTH_REQUIRED. A username collision (partial-unique index)
      // surfaces as a friendly VALIDATION_ERROR rather than a 500.
      let updated: typeof users.$inferSelect | undefined;
      try {
        [updated] = await db()
          .update(users)
          .set(patch)
          .where(and(eq(users.id, userId), isNull(users.deletedAt)))
          .returning();
      } catch (err) {
        if (isUniqueViolation(err)) {
          throw new AppError('VALIDATION_ERROR', `The username "${body.username}" is taken.`, 'username');
        }
        throw err;
      }
      if (!updated) {
        throw new AppError('AUTH_REQUIRED', 'User no longer exists; re-authenticate');
      }
      const response: UserResponse = { user: updated };
      return reply.code(200).send({ success: true, data: response });
    },
  );

  // ── DELETE /users/me ────────────────────────────────────────────────────
  fastify.delete(
    USERS_PATHS.me,
    { preHandler: fastify.authenticate },
    async (req, reply) => {
      const userId = req.user!.id;
      const issuedAt = req.user!.iat;
      requireRecentAuth(issuedAt, DELETE_REAUTH_WINDOW_SECONDS, 'Account deletion');

      // Make sure the user still exists (and isn't already soft-deleted).
      const existing = await getLiveUser(userId);
      if (!existing) {
        throw new AppError('NOT_FOUND', 'User not found.');
      }

      const now = new Date();
      await db().transaction(async (tx) => {
        // Visits → user_progress → user_achievements → challenge_results.
        // Most of these have FK ON DELETE CASCADE, but we delete explicitly
        // so the contract is auditable in the route handler and any future
        // FK-rule change can't silently leave orphans.
        const progressIds = (
          await tx
            .select({ id: userProgress.id })
            .from(userProgress)
            .where(eq(userProgress.userId, userId))
        ).map((r) => r.id);
        if (progressIds.length > 0) {
          await tx
            .delete(userProgressVisits)
            .where(inArray(userProgressVisits.userProgressId, progressIds));
        }
        await tx.delete(userProgress).where(eq(userProgress.userId, userId));
        await tx.delete(userAchievements).where(eq(userAchievements.userId, userId));
        await tx.delete(challengeResults).where(eq(challengeResults.userId, userId));

        // Soft-delete the user row last. `deletedAt` IS NOT NULL → every
        // subsequent `getLiveUser` returns null.
        await tx.update(users).set({ deletedAt: now }).where(eq(users.id, userId));

        // Q-07 — append to the immutable audit log. Same tx so the soft-delete
        // and the audit row land atomically.
        await tx.insert(usersDeletionLog).values({
          userId,
          triggeredBy: 'self',
          deletedAt: now,
          ipAddress: req.ip,
          userAgent: req.headers['user-agent'] ?? null,
        });
      });

      // J-01 — remove from both leaderboards. Best-effort, runs post-tx.
      await removeFromLeaderboard(userId);
      req.log.warn({ userId }, 'user account deleted');

      const response: DeleteUserMeResponse = { ok: true };
      return reply.code(200).send({ success: true, data: response });
    },
  );

  // ── GET /users/me/export ────────────────────────────────────────────────
  // Q-06 — GDPR data portability. V1 returns inline JSON; signed-URL flow
  // lands when the email/storage stack is provisioned (Resend + R2).
  fastify.get(
    USERS_PATHS.export,
    { preHandler: fastify.authenticate },
    async (req, reply) => {
      const userId = req.user!.id;
      requireRecentAuth(req.user!.iat, EXPORT_REAUTH_WINDOW_SECONDS, 'Data export');
      const user = await getLiveUser(userId);
      if (!user) {
        throw new AppError('NOT_FOUND', 'User not found.');
      }

      const [progressRows, challengeRows, achievementRows] = await Promise.all([
        db()
          .select({
            countryCode: countries.code,
            countryName: countries.name,
            firstExploredAt: userProgress.firstExploredAt,
            lastVisitedAt: userProgress.lastVisitedAt,
            completed: userProgress.completed,
            savedToJournal: userProgress.savedToJournal,
            journalNote: userProgress.journalNote,
          })
          .from(userProgress)
          .innerJoin(countries, eq(countries.id, userProgress.countryId))
          .where(eq(userProgress.userId, userId)),
        db()
          .select({
            countryCode: countries.code,
            countryName: countries.name,
            score: challengeResults.score,
            totalQuestions: challengeResults.totalQuestions,
            timeSeconds: challengeResults.timeSeconds,
            xpEarned: challengeResults.xpEarned,
            completedAt: challengeResults.completedAt,
          })
          .from(challengeResults)
          .innerJoin(countries, eq(countries.id, challengeResults.countryId))
          .where(eq(challengeResults.userId, userId)),
        db()
          .select({
            slug: achievementsTable.slug,
            title: achievementsTable.title,
            unlockedAt: userAchievements.unlockedAt,
          })
          .from(userAchievements)
          .innerJoin(
            achievementsTable,
            eq(achievementsTable.id, userAchievements.achievementId),
          )
          .where(eq(userAchievements.userId, userId)),
      ]);

      const response: ExportResponse = {
        generatedAt: new Date().toISOString(),
        user,
        progress: progressRows.map((r) => ({
          ...r,
          firstExploredAt: r.firstExploredAt.toISOString(),
          lastVisitedAt: r.lastVisitedAt.toISOString(),
        })),
        challenges: challengeRows.map((r) => ({
          ...r,
          completedAt: r.completedAt.toISOString(),
        })),
        achievements: achievementRows.map((r) => ({
          ...r,
          unlockedAt: r.unlockedAt.toISOString(),
        })),
      };
      return reply.code(200).send({ success: true, data: response });
    },
  );
};

export default usersRoutes;
