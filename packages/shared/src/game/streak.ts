// Streak rule per `07-GAMIFICATION §5`, on UTC calendar days:
//   first action → 1 · same day → unchanged · next day → +1 · gap → 1

export interface StreakState {
  streakDays: number;
  ticked: boolean;
  streakLastDate: Date;
}

const utcDay = (d: Date) => Math.floor(d.getTime() / 86_400_000);

export function tickStreak(
  previousLastDate: Date | null,
  previousStreakDays: number,
  now: Date,
): StreakState {
  if (previousLastDate && utcDay(previousLastDate) === utcDay(now)) {
    return { streakDays: previousStreakDays, ticked: false, streakLastDate: previousLastDate };
  }
  const consecutive = previousLastDate !== null && utcDay(now) - utcDay(previousLastDate) === 1;
  return {
    streakDays: consecutive ? previousStreakDays + 1 : 1,
    ticked: true,
    streakLastDate: now,
  };
}

/** The streak as it stands `now`: a missed day has already broken it. */
export function currentStreakDays(
  lastDate: Date | null,
  streakDays: number,
  now: Date,
): number {
  return lastDate && utcDay(now) - utcDay(lastDate) <= 1 ? streakDays : 0;
}
