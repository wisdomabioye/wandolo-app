// Pure-logic tests for the sign-in prompt controller.

import { describe, expect, it } from 'vitest';
import {
  evaluatePrompt,
  recordDismissal,
  type DismissalState,
  type SignInPromptTrigger,
} from './prompt-controller';

const T: SignInPromptTrigger = 'after-3-explorations';
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

describe('evaluatePrompt — anonymous gate', () => {
  it('never shows when user is not anonymous', () => {
    expect(
      evaluatePrompt({ now: 0, state: {}, trigger: T, isAnonymous: false }),
    ).toBe(false);
  });

  it('shows fresh trigger when user IS anonymous', () => {
    expect(
      evaluatePrompt({ now: 0, state: {}, trigger: T, isAnonymous: true }),
    ).toBe(true);
  });
});

describe('evaluatePrompt — cooldowns', () => {
  it('hides during the 24h cooldown after first dismissal', () => {
    const state: DismissalState = { [T]: { dismissedAt: 0, dismissCount: 1 } };
    expect(
      evaluatePrompt({ now: 23 * HOUR, state, trigger: T, isAnonymous: true }),
    ).toBe(false);
  });

  it('shows again after the 24h cooldown', () => {
    const state: DismissalState = { [T]: { dismissedAt: 0, dismissCount: 1 } };
    expect(
      evaluatePrompt({ now: 25 * HOUR, state, trigger: T, isAnonymous: true }),
    ).toBe(true);
  });

  it('extends cooldown to 7 days after 3 dismissals', () => {
    const state: DismissalState = { [T]: { dismissedAt: 0, dismissCount: 3 } };
    // 25h after dismissal — normally enough, but extended kicks in.
    expect(
      evaluatePrompt({ now: 25 * HOUR, state, trigger: T, isAnonymous: true }),
    ).toBe(false);
    expect(
      evaluatePrompt({ now: 8 * DAY, state, trigger: T, isAnonymous: true }),
    ).toBe(true);
  });

  it('per-trigger isolation: dismissing one trigger does not silence others', () => {
    const state: DismissalState = {
      'leaderboard-view': { dismissedAt: 0, dismissCount: 5 },
    };
    expect(
      evaluatePrompt({ now: 0, state, trigger: 'after-3-explorations', isAnonymous: true }),
    ).toBe(true);
  });
});

describe('recordDismissal', () => {
  it('creates a new record with count=1 when none existed', () => {
    const next = recordDismissal({ now: 1000, state: {}, trigger: T });
    expect(next[T]).toEqual({ dismissedAt: 1000, dismissCount: 1 });
  });

  it('increments dismissCount on repeat dismissal', () => {
    const state: DismissalState = { [T]: { dismissedAt: 0, dismissCount: 2 } };
    const next = recordDismissal({ now: 5000, state, trigger: T });
    expect(next[T]).toEqual({ dismissedAt: 5000, dismissCount: 3 });
  });

  it('preserves records for other triggers', () => {
    const state: DismissalState = {
      'leaderboard-view': { dismissedAt: 0, dismissCount: 1 },
    };
    const next = recordDismissal({ now: 5000, state, trigger: T });
    expect(next['leaderboard-view']).toEqual({ dismissedAt: 0, dismissCount: 1 });
    expect(next[T]).toEqual({ dismissedAt: 5000, dismissCount: 1 });
  });
});
