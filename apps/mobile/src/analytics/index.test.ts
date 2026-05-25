import { afterEach, describe, expect, it, vi } from 'vitest';
import { setAnalyticsAdapter, track } from './index';

afterEach(() => {
  // Restore the no-op default after each test.
  setAnalyticsAdapter(() => undefined);
});

describe('analytics adapter', () => {
  it('no-ops by default (does not throw)', () => {
    expect(() => track('signed_in', { provider: 'google' })).not.toThrow();
  });

  it('routes calls through a custom adapter', () => {
    const calls: [string, unknown][] = [];
    setAnalyticsAdapter((event, props) => {
      calls.push([event, props]);
    });
    track('challenge_completed', {
      countryId: 'c1',
      score: 5,
      timeSeconds: 30,
      xpEarned: 30,
    });
    expect(calls).toEqual([
      [
        'challenge_completed',
        { countryId: 'c1', score: 5, timeSeconds: 30, xpEarned: 30 },
      ],
    ]);
  });

  it('returns the previous adapter so callers can restore it', () => {
    const mock = vi.fn();
    const prev = setAnalyticsAdapter(mock);
    setAnalyticsAdapter(prev);
    track('signed_out', {});
    expect(mock).not.toHaveBeenCalled();
  });
});
