// Streak reminder as a local notification (there is no push server).

import * as Notifications from 'expo-notifications';
import type { ProgressState } from '@wandolo/shared';

const DAY_MS = 86_400_000;

/** When to remind: about a day after the last activity — so around the
 *  player's usual time — but never before the next UTC day, when acting can
 *  extend the streak. `null` when there's no streak left to protect. */
export function nextReminderAt(
  progress: Pick<ProgressState, 'streakLastDate' | 'streakDays'>,
  now: Date,
): Date | null {
  if (!progress.streakLastDate || progress.streakDays === 0) return null;
  const last = new Date(progress.streakLastDate).getTime();
  const nextDay = (Math.floor(last / DAY_MS) + 1) * DAY_MS;
  const at = Math.max(last + 23 * 60 * 60_000, nextDay);
  return at > now.getTime() ? new Date(at) : null;
}

/** Replace any pending reminder. Asks for permission only once there's a
 *  streak worth protecting. */
export async function scheduleStreakReminder(
  progress: ProgressState,
  now = new Date(),
): Promise<void> {
  const at = nextReminderAt(progress, now);
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!at) return;
  const existing = await Notifications.getPermissionsAsync();
  const granted =
    existing.granted ||
    (existing.canAskAgain && (await Notifications.requestPermissionsAsync()).granted);
  if (!granted) return;
  await Notifications.scheduleNotificationAsync({
    content: {
      title: 'Keep your streak going',
      body: `${progress.streakDays}-day streak — explore one more country today.`,
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: at },
  });
}
