// Pure timing logic for the challenge timer (H-06). UI lives in
// challenge-timer.tsx; the math here is testable in isolation.

import { CHALLENGE_TIME_LIMIT_SECONDS } from '@wandolo/shared';

/** Color-progression thresholds in remaining-seconds. */
export const TIMER_WARNING_AT_SECONDS = 30;
export const TIMER_DANGER_AT_SECONDS = 10;

export type TimerSeverity = 'ok' | 'warning' | 'danger';

export function severityForRemaining(remainingSeconds: number): TimerSeverity {
  if (remainingSeconds <= TIMER_DANGER_AT_SECONDS) return 'danger';
  if (remainingSeconds <= TIMER_WARNING_AT_SECONDS) return 'warning';
  return 'ok';
}

/** Seconds remaining given a session start (ms-epoch) and the current time. */
export function remainingSeconds(
  startedAt: number,
  pausedMs: number,
  now: number,
  limit = CHALLENGE_TIME_LIMIT_SECONDS,
): number {
  const elapsedMs = Math.max(0, now - startedAt - pausedMs);
  const elapsedSeconds = Math.floor(elapsedMs / 1000);
  return Math.max(0, limit - elapsedSeconds);
}

/** Progress 0..1 — useful for a horizontal bar fill. */
export function timerProgress(
  startedAt: number,
  pausedMs: number,
  now: number,
  limit = CHALLENGE_TIME_LIMIT_SECONDS,
): number {
  const remaining = remainingSeconds(startedAt, pausedMs, now, limit);
  return remaining / limit;
}
