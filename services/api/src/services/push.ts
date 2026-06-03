// Push registry + targeting (Phase T). Device-token CRUD and the queries that
// decide who to notify. Sending lives in expoPush.ts; the cron CLI wires them.

import { and, eq, gt, inArray, isNull, sql } from 'drizzle-orm';
import type { PushPlatform } from '@wandolo/shared';
import { db } from '../db/client.js';
import { deviceTokens } from '../db/schema/deviceTokens.js';
import { users } from '../db/schema/users.js';

type Database = ReturnType<typeof db>;

/** Register or refresh a device token. Upsert on the token so a device that
 *  changed hands is re-assigned to the current user (and `last_seen` bumped). */
export async function registerDeviceToken(
  database: Database,
  userId: string,
  token: string,
  platform: PushPlatform,
): Promise<void> {
  await database
    .insert(deviceTokens)
    .values({ userId, token, platform })
    .onConflictDoUpdate({
      target: deviceTokens.token,
      set: { userId, platform, lastSeenAt: new Date() },
    });
}

/** Remove this device's token (sign-out). Scoped to the owner so a caller can't
 *  delete another user's registration. */
export async function removeDeviceToken(
  database: Database,
  userId: string,
  token: string,
): Promise<void> {
  await database
    .delete(deviceTokens)
    .where(and(eq(deviceTokens.token, token), eq(deviceTokens.userId, userId)));
}

/** Every registered Expo token for a set of users. */
export async function tokensForUsers(
  database: Database,
  userIds: readonly string[],
): Promise<string[]> {
  if (userIds.length === 0) return [];
  const rows = await database
    .select({ token: deviceTokens.token })
    .from(deviceTokens)
    .where(inArray(deviceTokens.userId, [...userIds]));
  return rows.map((r) => r.token);
}

/** Delete a set of tokens regardless of owner — used to reap tokens Expo reports
 *  as `DeviceNotRegistered` (uninstalled apps) so broadcasts stop re-sending. */
export async function pruneDeviceTokens(
  database: Database,
  tokens: readonly string[],
): Promise<void> {
  if (tokens.length === 0) return;
  await database.delete(deviceTokens).where(inArray(deviceTokens.token, [...tokens]));
}

/** The UTC calendar date (YYYY-MM-DD) `offsetDays` from `d`. */
function utcDateString(d: Date, offsetDays: number): string {
  const shifted = new Date(d);
  shifted.setUTCDate(shifted.getUTCDate() + offsetDays);
  return shifted.toISOString().slice(0, 10);
}

/** Users whose streak is AT RISK: active yesterday (UTC) but not yet today, with
 *  a live streak. `now` is injected so the boundary is testable. Both sides of the
 *  date comparison are UTC: the column is converted to its UTC calendar day, and
 *  "yesterday" is computed in UTC in JS — so the result never depends on the
 *  database session timezone (which isn't pinned). */
export async function usersDueForStreakReminder(
  database: Database,
  now: Date,
): Promise<string[]> {
  const yesterdayUtc = utcDateString(now, -1);
  const rows = await database
    .select({ id: users.id })
    .from(users)
    .where(
      and(
        isNull(users.deletedAt),
        gt(users.streakDays, 0),
        sql`date(${users.streakLastDate} AT TIME ZONE 'UTC') = ${yesterdayUtc}`,
      ),
    );
  return rows.map((r) => r.id);
}
