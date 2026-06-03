// Streak-reminder job (Phase T). Finds users whose streak is at risk today and
// pushes them a nudge. Pure orchestration over injected db + fetch + clock, so
// it's unit-testable; the CLI shim wires the real effects.

import type { db } from '../db/client.js';
import { buildExpoPushMessages, sendExpoPush } from '../services/expoPush.js';
import { pruneDeviceTokens, tokensForUsers, usersDueForStreakReminder } from '../services/push.js';

/** Notification copy — single source so a wording change is one edit. */
export const STREAK_REMINDER_CONTENT = {
  title: 'Keep your streak alive! 🔥',
  body: 'Explore a country or take a challenge before midnight to keep it going.',
} as const;

export interface StreakReminderDeps {
  database: ReturnType<typeof db>;
  fetch: typeof globalThis.fetch;
  now: Date;
}

export async function runStreakReminders(
  deps: StreakReminderDeps,
): Promise<{ users: number; sent: number; pruned: number }> {
  const userIds = await usersDueForStreakReminder(deps.database, deps.now);
  if (userIds.length === 0) return { users: 0, sent: 0, pruned: 0 };
  const tokens = await tokensForUsers(deps.database, userIds);
  const messages = buildExpoPushMessages(tokens, STREAK_REMINDER_CONTENT);
  const { sent, invalidTokens } = await sendExpoPush(messages, { fetch: deps.fetch });
  // Reap tokens Expo rejected (uninstalled apps) so they stop costing future sends.
  await pruneDeviceTokens(deps.database, invalidTokens);
  return { users: userIds.length, sent, pruned: invalidTokens.length };
}
