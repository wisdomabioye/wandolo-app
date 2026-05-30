import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mock prompt-controller before the store imports it (same pattern as
// signInPrompt.test.ts) — keeps cooldown logic out of the test.
const shouldShowPromptMock = vi.fn<(t: string, anon: boolean) => boolean>();
vi.mock('./prompt-controller', () => ({
  shouldShowPrompt: (t: string, anon: boolean) => shouldShowPromptMock(t, anon),
}));

import {
  EXPLORATION_PROMPT_THRESHOLD,
  LEVEL_PROMPT_THRESHOLD,
  STREAK_PROMPT_THRESHOLD,
  evaluateOutcomeTriggers,
  fireOutcomeTriggers,
  shouldFireExplorationCountTrigger,
} from './signInPromptTriggers';
import { useSignInPromptStore } from '../stores/signInPrompt';
import { useAuthStore } from '../stores/auth';
import { fakeUser } from '../__tests__/fixtures/user';

const ANON_USER = fakeUser({ authProvider: 'anonymous', email: null });

beforeEach(() => {
  shouldShowPromptMock.mockReset();
  shouldShowPromptMock.mockReturnValue(true);
  useSignInPromptStore.setState({ visible: false, trigger: null, isUserInitiated: false });
  useAuthStore.getState().clear();
});

afterEach(() => {
  useSignInPromptStore.setState({ visible: false, trigger: null, isUserInitiated: false });
  useAuthStore.getState().clear();
});

describe('evaluateOutcomeTriggers (pure)', () => {
  it('returns level-3 when leveledUp + newLevel meets threshold', () => {
    expect(evaluateOutcomeTriggers({ leveledUp: true, newLevel: LEVEL_PROMPT_THRESHOLD })).toEqual([
      'level-3',
    ]);
  });

  it('returns streak-7-days when streakUpdated + currentStreak meets threshold', () => {
    expect(
      evaluateOutcomeTriggers({ streakUpdated: true, currentStreak: STREAK_PROMPT_THRESHOLD }),
    ).toEqual(['streak-7-days']);
  });

  it('returns BOTH with streak first (so level-3 wins store last-write)', () => {
    expect(
      evaluateOutcomeTriggers({
        leveledUp: true,
        newLevel: LEVEL_PROMPT_THRESHOLD,
        streakUpdated: true,
        currentStreak: STREAK_PROMPT_THRESHOLD,
      }),
    ).toEqual(['streak-7-days', 'level-3']);
  });

  it('returns empty when leveledUp=true but level below threshold', () => {
    expect(
      evaluateOutcomeTriggers({ leveledUp: true, newLevel: LEVEL_PROMPT_THRESHOLD - 1 }),
    ).toEqual([]);
  });

  it('returns empty when streakUpdated=true but streak below threshold', () => {
    expect(
      evaluateOutcomeTriggers({ streakUpdated: true, currentStreak: STREAK_PROMPT_THRESHOLD - 1 }),
    ).toEqual([]);
  });

  it('returns empty when level threshold met but leveledUp=false (already at that level)', () => {
    expect(evaluateOutcomeTriggers({ leveledUp: false, newLevel: 99 })).toEqual([]);
  });

  it('returns empty when streak threshold met but streakUpdated=false (already streaking)', () => {
    expect(evaluateOutcomeTriggers({ streakUpdated: false, currentStreak: 99 })).toEqual([]);
  });

  it('returns empty when no signals are passed', () => {
    expect(evaluateOutcomeTriggers({})).toEqual([]);
  });
});

describe('fireOutcomeTriggers (integration with store)', () => {
  it('calls requestPrompt for each evaluated trigger in order', () => {
    useAuthStore.getState().setUser(ANON_USER, true);

    fireOutcomeTriggers({
      leveledUp: true,
      newLevel: LEVEL_PROMPT_THRESHOLD,
      streakUpdated: true,
      currentStreak: STREAK_PROMPT_THRESHOLD,
    });

    // store fired both — last write wins, level-3 sticks.
    expect(useSignInPromptStore.getState()).toMatchObject({
      visible: true,
      trigger: 'level-3',
    });
    expect(shouldShowPromptMock).toHaveBeenCalledWith('streak-7-days', true);
    expect(shouldShowPromptMock).toHaveBeenCalledWith('level-3', true);
  });

  it('does nothing when outcome triggers no rules', () => {
    useAuthStore.getState().setUser(ANON_USER, true);
    fireOutcomeTriggers({ leveledUp: false });
    expect(useSignInPromptStore.getState().visible).toBe(false);
    expect(shouldShowPromptMock).not.toHaveBeenCalled();
  });

  it('no-ops for a non-anonymous user (store gate)', () => {
    useAuthStore.getState().setUser({ ...ANON_USER, authProvider: 'google' }, false);
    shouldShowPromptMock.mockReturnValue(false); // controller refuses non-anon

    fireOutcomeTriggers({ leveledUp: true, newLevel: LEVEL_PROMPT_THRESHOLD });

    expect(useSignInPromptStore.getState().visible).toBe(false);
  });
});

describe('shouldFireExplorationCountTrigger (pure)', () => {
  it('true when anonymous AND count meets threshold', () => {
    expect(
      shouldFireExplorationCountTrigger({
        isAnonymous: true,
        countriesExplored: EXPLORATION_PROMPT_THRESHOLD,
      }),
    ).toBe(true);
  });

  it('true when anonymous AND count exceeds threshold', () => {
    expect(
      shouldFireExplorationCountTrigger({
        isAnonymous: true,
        countriesExplored: EXPLORATION_PROMPT_THRESHOLD + 10,
      }),
    ).toBe(true);
  });

  it('false when anonymous but count below threshold', () => {
    expect(
      shouldFireExplorationCountTrigger({
        isAnonymous: true,
        countriesExplored: EXPLORATION_PROMPT_THRESHOLD - 1,
      }),
    ).toBe(false);
  });

  it('false for a non-anonymous user even if count meets threshold', () => {
    expect(
      shouldFireExplorationCountTrigger({
        isAnonymous: false,
        countriesExplored: 99,
      }),
    ).toBe(false);
  });
});
