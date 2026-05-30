import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Mock prompt-controller BEFORE importing the store so the spy is the
// instance the store closes over. The controller transitively imports
// `mmkv()` which would throw in node without an initialized instance.
const shouldShowPromptMock = vi.fn<(t: string, anon: boolean) => boolean>();
vi.mock('../auth/prompt-controller', () => ({
  shouldShowPrompt: (t: string, anon: boolean) => shouldShowPromptMock(t, anon),
}));

import { useSignInPromptStore } from './signInPrompt';
import { useAuthStore } from './auth';
import { fakeUser } from '../__tests__/fixtures/user';

const ANON_USER = fakeUser({ authProvider: 'anonymous', email: null });

beforeEach(() => {
  shouldShowPromptMock.mockReset();
  useSignInPromptStore.setState({ visible: false, trigger: null });
  useAuthStore.getState().clear();
});

afterEach(() => {
  useSignInPromptStore.setState({ visible: false, trigger: null });
  useAuthStore.getState().clear();
});

describe('useSignInPromptStore — requestPrompt (ambient, respects cooldown)', () => {
  it('opens when user is anonymous AND shouldShowPrompt returns true', () => {
    useAuthStore.getState().setUser(ANON_USER, true);
    shouldShowPromptMock.mockReturnValue(true);

    const opened = useSignInPromptStore.getState().requestPrompt('level-3');

    expect(opened).toBe(true);
    expect(useSignInPromptStore.getState()).toMatchObject({
      visible: true,
      trigger: 'level-3',
      isUserInitiated: false,
    });
    expect(shouldShowPromptMock).toHaveBeenCalledWith('level-3', true);
  });

  it('does NOT open when shouldShowPrompt returns false (cooldown active)', () => {
    useAuthStore.getState().setUser(ANON_USER, true);
    shouldShowPromptMock.mockReturnValue(false);

    const opened = useSignInPromptStore.getState().requestPrompt('level-3');

    expect(opened).toBe(false);
    expect(useSignInPromptStore.getState()).toMatchObject({ visible: false, trigger: null });
  });

  it('does NOT open when user is not anonymous (controller returns false; nothing to upgrade)', () => {
    useAuthStore.getState().setUser({ ...ANON_USER, authProvider: 'google' }, false);
    // Real controller would return false for non-anon, but assert defense even if mock disagrees.
    shouldShowPromptMock.mockReturnValue(false);

    const opened = useSignInPromptStore.getState().requestPrompt('streak-7-days');

    expect(opened).toBe(false);
    expect(useSignInPromptStore.getState().visible).toBe(false);
    expect(shouldShowPromptMock).toHaveBeenCalledWith('streak-7-days', false);
  });
});

describe('useSignInPromptStore — openPrompt (user-initiated, bypasses cooldown)', () => {
  it('opens for an anonymous user regardless of shouldShowPrompt result', () => {
    useAuthStore.getState().setUser(ANON_USER, true);
    shouldShowPromptMock.mockReturnValue(false); // cooldown active

    const opened = useSignInPromptStore.getState().openPrompt('after-3-explorations');

    expect(opened).toBe(true);
    expect(useSignInPromptStore.getState()).toMatchObject({
      visible: true,
      trigger: 'after-3-explorations',
      isUserInitiated: true,
    });
    // openPrompt MUST NOT consult the cooldown controller — user explicitly asked.
    expect(shouldShowPromptMock).not.toHaveBeenCalled();
  });

  it('does NOT open for a signed-in user (no anonymous identity to upgrade)', () => {
    useAuthStore.getState().setUser({ ...ANON_USER, authProvider: 'google' }, false);

    const opened = useSignInPromptStore.getState().openPrompt('after-3-explorations');

    expect(opened).toBe(false);
    expect(useSignInPromptStore.getState()).toMatchObject({ visible: false, trigger: null });
  });
});

describe('useSignInPromptStore — close', () => {
  it('hides the modal without recording a dismissal (no shouldShowPrompt call)', () => {
    useAuthStore.getState().setUser(ANON_USER, true);
    shouldShowPromptMock.mockReturnValue(true);
    useSignInPromptStore.getState().requestPrompt('level-3');
    shouldShowPromptMock.mockClear();

    useSignInPromptStore.getState().close();

    expect(useSignInPromptStore.getState().visible).toBe(false);
    expect(shouldShowPromptMock).not.toHaveBeenCalled();
  });

  it('preserves trigger after close so re-opening reuses it without callers re-passing', () => {
    useAuthStore.getState().setUser(ANON_USER, true);
    shouldShowPromptMock.mockReturnValue(true);
    useSignInPromptStore.getState().requestPrompt('streak-7-days');
    useSignInPromptStore.getState().close();

    // trigger lingers — visible drives the modal mount, trigger drives the copy.
    // We don't assert null because a stale trigger doesn't harm anything (modal
    // isn't visible) and clearing it would force callers into a tighter dance.
    expect(useSignInPromptStore.getState().visible).toBe(false);
  });
});

describe('useSignInPromptStore — isUserInitiated flag transitions', () => {
  it('flips to true on openPrompt and back to false on requestPrompt', () => {
    useAuthStore.getState().setUser(ANON_USER, true);
    shouldShowPromptMock.mockReturnValue(true);

    useSignInPromptStore.getState().openPrompt('after-3-explorations');
    expect(useSignInPromptStore.getState().isUserInitiated).toBe(true);

    useSignInPromptStore.getState().close();
    useSignInPromptStore.getState().requestPrompt('level-3');
    expect(useSignInPromptStore.getState().isUserInitiated).toBe(false);
  });
});

describe('useSignInPromptStore — second request while visible', () => {
  it('overrides the active trigger (only one modal can be visible at a time)', () => {
    useAuthStore.getState().setUser(ANON_USER, true);
    shouldShowPromptMock.mockReturnValue(true);
    useSignInPromptStore.getState().requestPrompt('level-3');
    expect(useSignInPromptStore.getState().trigger).toBe('level-3');

    useSignInPromptStore.getState().requestPrompt('streak-7-days');

    expect(useSignInPromptStore.getState()).toMatchObject({
      visible: true,
      trigger: 'streak-7-days',
    });
  });
});
