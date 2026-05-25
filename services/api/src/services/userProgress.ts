// Shared user-related query helpers.
//
// `getLiveUser` and `hasUserExploredCountry` are both used by multiple
// routes — extracting them keeps the soft-delete filter consistent and
// avoids repeating the (userId, countryId) predicate.

import { and, eq, isNull } from 'drizzle-orm';
import { db } from '../db/client.js';
import { userProgress } from '../db/schema/userProgress.js';
import { users, type User } from '../db/schema/users.js';

/** True iff the user has any user_progress row for this country. */
export async function hasUserExploredCountry(
  userId: string,
  countryId: string,
): Promise<boolean> {
  const rows = await db()
    .select({ id: userProgress.id })
    .from(userProgress)
    .where(
      and(eq(userProgress.userId, userId), eq(userProgress.countryId, countryId)),
    )
    .limit(1);
  return rows.length > 0;
}

/**
 * Fetch a user by id, treating soft-deleted (`deletedAt IS NOT NULL`) rows
 * as missing. Every auth-touching read should funnel through this so the
 * F-13 soft-delete contract isn't accidentally bypassed.
 */
export async function getLiveUser(userId: string): Promise<User | null> {
  const rows = await db()
    .select()
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.deletedAt)))
    .limit(1);
  return rows[0] ?? null;
}
