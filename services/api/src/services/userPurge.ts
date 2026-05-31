// Q-07 — permanent (hard) purge of soft-deleted users past the GDPR retention
// window.
//
// `DELETE /users/me` SOFT-deletes (sets `users.deletedAt`) so the account can be
// restored / audited during a cooldown. This sweep permanently erases the
// PII-bearing `users` row once the window has elapsed. The DB does the rest:
//   - every user-owned table (user_progress, user_achievements, challenge_results,
//     path_completions, …) FKs `ON DELETE CASCADE`, so children vanish with the row;
//   - `users_deletion_log` FKs `ON DELETE SET NULL`, so the immutable audit trail
//     survives (it loses only the back-pointer).
//
// Run by the deploy host's scheduler (cron / Fly machine / GitHub Action) via
// `pnpm job:purge-deleted` — see `jobs/purgeDeletedUsers.cli.ts`. Kept as a pure
// function (clock + window injectable) so it's deterministically testable.

import { and, isNotNull, lt } from 'drizzle-orm';
import { db } from '../db/client.js';
import { users } from '../db/schema/users.js';

/** GDPR retention window: soft-deleted rows are kept this long (restore / audit
 *  cooldown), then permanently erased. */
export const ACCOUNT_DELETION_RETENTION_DAYS = 30;

const MS_PER_DAY = 24 * 60 * 60 * 1000;

export interface PurgeDeletedUsersOptions {
  /** Override "now" for deterministic tests. Defaults to the wall clock. */
  now?: Date;
  /** Override the retention window in days. Defaults to
   *  `ACCOUNT_DELETION_RETENTION_DAYS`. */
  retentionDays?: number;
}

/** Permanently delete every user whose soft-delete is strictly older than the
 *  retention window. Returns the number of rows purged. */
export async function purgeDeletedUsers(
  opts: PurgeDeletedUsersOptions = {},
): Promise<number> {
  const now = opts.now ?? new Date();
  const retentionDays = opts.retentionDays ?? ACCOUNT_DELETION_RETENTION_DAYS;
  const cutoff = new Date(now.getTime() - retentionDays * MS_PER_DAY);

  const purged = await db()
    .delete(users)
    .where(and(isNotNull(users.deletedAt), lt(users.deletedAt, cutoff)))
    .returning({ id: users.id });

  return purged.length;
}
