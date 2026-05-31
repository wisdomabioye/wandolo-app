import { describe, expect, it } from 'vitest';
import { CHALLENGE_TIME_LIMIT_SECONDS } from '@wandolo/shared';
import {
  TIMER_DANGER_AT_SECONDS,
  TIMER_WARNING_AT_SECONDS,
  remainingSeconds,
  severityForRemaining,
  timerProgress,
} from './challenge-timer.helpers';

describe('severityForRemaining', () => {
  it('is "ok" above the warning threshold', () => {
    expect(severityForRemaining(TIMER_WARNING_AT_SECONDS + 1)).toBe('ok');
    expect(severityForRemaining(CHALLENGE_TIME_LIMIT_SECONDS)).toBe('ok');
  });
  it('is "warning" inside the warning band', () => {
    expect(severityForRemaining(TIMER_WARNING_AT_SECONDS)).toBe('warning');
    expect(severityForRemaining(TIMER_DANGER_AT_SECONDS + 1)).toBe('warning');
  });
  it('is "danger" inside the danger band including 0', () => {
    expect(severityForRemaining(TIMER_DANGER_AT_SECONDS)).toBe('danger');
    expect(severityForRemaining(0)).toBe('danger');
  });
});

describe('remainingSeconds', () => {
  it('returns the full limit at t=0', () => {
    expect(remainingSeconds(1000, 0, 1000)).toBe(CHALLENGE_TIME_LIMIT_SECONDS);
  });
  it('decreases as time passes', () => {
    expect(remainingSeconds(0, 0, 5_000)).toBe(CHALLENGE_TIME_LIMIT_SECONDS - 5);
    expect(remainingSeconds(0, 0, 30_000)).toBe(CHALLENGE_TIME_LIMIT_SECONDS - 30);
  });
  it('accounts for paused time', () => {
    // 10s elapsed, 4s paused → effective elapsed = 6s.
    expect(remainingSeconds(0, 4_000, 10_000)).toBe(CHALLENGE_TIME_LIMIT_SECONDS - 6);
  });
  it('clamps to 0 at and past the limit', () => {
    expect(remainingSeconds(0, 0, 60_000)).toBe(0);
    expect(remainingSeconds(0, 0, 999_000)).toBe(0);
  });
  it('is safe against clock skew (negative now-startedAt)', () => {
    expect(remainingSeconds(10_000, 0, 5_000)).toBe(CHALLENGE_TIME_LIMIT_SECONDS);
  });
});

describe('timerProgress', () => {
  it('returns 1 at t=0', () => {
    expect(timerProgress(0, 0, 0)).toBe(1);
  });
  it('returns 0 at the limit', () => {
    expect(timerProgress(0, 0, 60_000)).toBe(0);
  });
  it('returns 0.5 at half-time', () => {
    expect(timerProgress(0, 0, 30_000)).toBeCloseTo(0.5, 2);
  });
});
