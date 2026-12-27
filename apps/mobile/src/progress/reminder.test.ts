import * as Notifications from 'expo-notifications';
import { describe, expect, it, vi } from 'vitest';
import { emptyProgress } from '@wandolo/shared';
import { nextReminderAt, scheduleStreakReminder } from './reminder';

const at = (iso: string) => new Date(iso);
const streak = (streakLastDate: string) => ({ ...emptyProgress(), streakDays: 3, streakLastDate });

describe('nextReminderAt', () => {
  it('reminds about a day later, on the next UTC day', () => {
    const next = nextReminderAt(streak('2027-01-01T18:00:00.000Z'), at('2027-01-01T18:00:01Z'));
    expect(next?.toISOString()).toBe('2027-01-02T17:00:00.000Z');
  });

  it('never reminds on the same day as the activity', () => {
    const next = nextReminderAt(streak('2027-01-01T00:10:00.000Z'), at('2027-01-01T01:00:00Z'));
    expect(next?.toISOString()).toBe('2027-01-02T00:00:00.000Z');
  });

  it('is null without a streak or once the time has passed', () => {
    expect(nextReminderAt(emptyProgress(), at('2027-01-01T00:00:00Z'))).toBeNull();
    expect(nextReminderAt(streak('2027-01-01T18:00:00.000Z'), at('2027-01-05T00:00:00Z'))).toBeNull();
  });
});

describe('scheduleStreakReminder', () => {
  it('cancels, and asks nothing when there is no streak', async () => {
    await scheduleStreakReminder(emptyProgress(), at('2027-01-01T00:00:00Z'));
    expect(Notifications.cancelAllScheduledNotificationsAsync).toHaveBeenCalled();
    expect(Notifications.requestPermissionsAsync).not.toHaveBeenCalled();
  });

  it('schedules once permitted', async () => {
    vi.mocked(Notifications.scheduleNotificationAsync).mockClear();
    await scheduleStreakReminder(streak('2027-01-01T18:00:00.000Z'), at('2027-01-01T19:00:00Z'));
    expect(Notifications.scheduleNotificationAsync).toHaveBeenCalledOnce();
  });
});
