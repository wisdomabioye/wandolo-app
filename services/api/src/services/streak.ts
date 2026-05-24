// Pure streak rule per `07-GAMIFICATION §5`. Extracted to its own module so
// F-04 (and later I-04 / I-05) share one source of truth.
//
// Rule:
//   - First action ever            → streak = 1, ticked = true
//   - Action same calendar day     → no change, ticked = false
//   - Action next calendar day     → streak += 1, ticked = true
//   - Action 2+ days later         → streak resets to 1, ticked = true
//
// Dates are compared as UTC day-strings. Per-user-tz refinement is a Phase T
// concern; doing it here would require the user's `tz` at every call.

export interface StreakState {
  /** Current consecutive-day count *after* this tick. */
  streakDays: number;
  /** True iff the streak counter actually changed in this tick. */
  ticked: boolean;
  /** Day-anchor to persist on the user row. */
  streakLastDate: Date;
}

function dayKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function tickStreak(
  previousLastDate: Date | null,
  previousStreakDays: number,
  now: Date,
): StreakState {
  if (!previousLastDate) {
    return { streakDays: 1, ticked: true, streakLastDate: now };
  }
  const prevKey = dayKey(previousLastDate);
  const nowKey = dayKey(now);
  if (prevKey === nowKey) {
    return {
      streakDays: previousStreakDays,
      ticked: false,
      streakLastDate: previousLastDate,
    };
  }
  // Day diff in calendar days, assuming UTC.
  const msPerDay = 86_400_000;
  const prevMidnight = Date.UTC(
    previousLastDate.getUTCFullYear(),
    previousLastDate.getUTCMonth(),
    previousLastDate.getUTCDate(),
  );
  const nowMidnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const dayDiff = Math.round((nowMidnight - prevMidnight) / msPerDay);

  if (dayDiff === 1) {
    return {
      streakDays: previousStreakDays + 1,
      ticked: true,
      streakLastDate: now,
    };
  }
  // Gap of 2+ days (or any negative — clock skew defends).
  return { streakDays: 1, ticked: true, streakLastDate: now };
}
