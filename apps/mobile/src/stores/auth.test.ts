import { afterEach, describe, expect, it } from 'vitest';
import { useAuthStore } from './auth';
import { fakeUser } from '../__tests__/fixtures/user';

afterEach(() => {
  // Reset to initial state between tests.
  useAuthStore.setState({ user: null, isAnonymous: false, status: 'loading' });
});

describe('useAuthStore', () => {
  it('starts in loading state with no user', () => {
    const s = useAuthStore.getState();
    expect(s.user).toBeNull();
    expect(s.isAnonymous).toBe(false);
    expect(s.status).toBe('loading');
  });

  it('setUser({isAnonymous:true}) sets status to "anonymous"', () => {
    const u = fakeUser();
    useAuthStore.getState().setUser(u, true);
    const s = useAuthStore.getState();
    expect(s.user).toBe(u);
    expect(s.isAnonymous).toBe(true);
    expect(s.status).toBe('anonymous');
  });

  it('setUser({isAnonymous:false}) sets status to "authenticated"', () => {
    useAuthStore.getState().setUser(fakeUser(), false);
    expect(useAuthStore.getState().status).toBe('authenticated');
  });

  it('clear() resets user and sets status to "unauthenticated"', () => {
    useAuthStore.getState().setUser(fakeUser(), true);
    useAuthStore.getState().clear();
    const s = useAuthStore.getState();
    expect(s.user).toBeNull();
    expect(s.isAnonymous).toBe(false);
    expect(s.status).toBe('unauthenticated');
  });
});
