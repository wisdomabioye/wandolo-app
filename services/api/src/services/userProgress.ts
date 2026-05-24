// Shared user_progress query helpers.

import { and, eq } from 'drizzle-orm';
import { db } from '../db/client.js';
import { userProgress } from '../db/schema/userProgress.js';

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
