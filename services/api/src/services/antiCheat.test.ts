import { describe, expect, it } from 'vitest';
import {
  ANTI_CHEAT_WINDOWS,
  countWithinWindow,
  exceedsRateThreshold,
} from './antiCheat.js';

const minutes = (n: number): number => n * 60_000;
const ago = (now: Date, ms: number): Date => new Date(now.getTime() - ms);

describe('countWithinWindow', () => {
  const now = new Date('2026-05-25T12:00:00Z');
  it('returns 0 for empty input', () => {
    expect(countWithinWindow([], minutes(1), now)).toBe(0);
  });
  it('counts events at or after the cutoff (inclusive)', () => {
    const ts = [ago(now, 30_000), ago(now, 70_000), ago(now, 5_000)];
    expect(countWithinWindow(ts, 60_000, now)).toBe(2);
  });
  it('excludes events older than the window', () => {
    const ts = [ago(now, 120_000), ago(now, 90_000)];
    expect(countWithinWindow(ts, 60_000, now)).toBe(0);
  });
  it('includes future-dated events defensively', () => {
    const ts = [new Date(now.getTime() + 5_000)];
    expect(countWithinWindow(ts, 60_000, now)).toBe(1);
  });
});

describe('exceedsRateThreshold', () => {
  const now = new Date('2026-05-25T12:00:00Z');
  it('false when count < threshold', () => {
    const ts = Array.from({ length: 3 }, (_, i) => ago(now, i * 100));
    expect(exceedsRateThreshold(ts, { windowMs: 60_000, threshold: 5 }, now)).toBe(false);
  });
  it('true when count meets threshold exactly', () => {
    const ts = Array.from({ length: 5 }, (_, i) => ago(now, i * 100));
    expect(exceedsRateThreshold(ts, { windowMs: 60_000, threshold: 5 }, now)).toBe(true);
  });
  it('uses provided window scope', () => {
    // 29 events all within the past 3 seconds — under the explore threshold
    // (30) but well over the challenge threshold (5).
    const ts = Array.from({ length: 29 }, (_, i) => ago(now, i * 100));
    expect(exceedsRateThreshold(ts, ANTI_CHEAT_WINDOWS.explore, now)).toBe(false);
    expect(exceedsRateThreshold(ts, ANTI_CHEAT_WINDOWS.challengeSubmit, now)).toBe(true);
  });
});

describe('ANTI_CHEAT_WINDOWS', () => {
  it('explore threshold sits well above the daily cap (F-15 = 5/day)', () => {
    expect(ANTI_CHEAT_WINDOWS.explore.threshold).toBeGreaterThan(5);
  });
});
