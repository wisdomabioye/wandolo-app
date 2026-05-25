// O-07 — Lightweight anti-cheat rate detector.
//
// V1: a pure sliding-window predicate. Caller threads in the user's recent
// event timestamps (durable storage is a future stage — for now, callers
// pull from `challenge_results` / `user_progress_visits` for the same
// effect). Returns true when the count of events in the past `windowMs`
// equals or exceeds `threshold` — caller fires a `daily_limit_reached`
// or analytics event.

export interface RateWindow {
  windowMs: number;
  threshold: number;
}

/** Default thresholds — tunable per-call. Numbers picked deliberately above
 *  the daily-explore cap (F-15 = 5/day) so this only catches genuine abuse. */
export const ANTI_CHEAT_WINDOWS = {
  explore: { windowMs: 60_000, threshold: 30 } as RateWindow,
  challengeSubmit: { windowMs: 60_000, threshold: 5 } as RateWindow,
} as const;

/** Number of timestamps within `windowMs` of `now`, inclusive. */
export function countWithinWindow(
  timestamps: readonly Date[],
  windowMs: number,
  now: Date = new Date(),
): number {
  const cutoff = now.getTime() - windowMs;
  let count = 0;
  for (const t of timestamps) {
    if (t.getTime() >= cutoff) count += 1;
  }
  return count;
}

/** Returns true when the new event would cross the threshold. */
export function exceedsRateThreshold(
  priorTimestamps: readonly Date[],
  window: RateWindow,
  now: Date = new Date(),
): boolean {
  return countWithinWindow(priorTimestamps, window.windowMs, now) >= window.threshold;
}
