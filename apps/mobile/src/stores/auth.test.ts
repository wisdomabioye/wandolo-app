import { afterEach, describe, expect, it } from 'vitest';
import type { User } from '@roamer/shared';
import { useAuthStore } from './auth';

const fakeUser = (): User => ({
  id: '11111111-2222-3333-4444-555555555555',
  authProviderUid: 'uid-1',
  authProvider: 'anonymous',
  email: null,
  username: null,
  displayName: null,
  avatarUrl: null,
  xpTotal: 0,
  level: 1,
  streakDays: 0,
  streakLastDate: null,
  isPremium: false,
  premiumExpiresAt: null,
  countriesExploredCount: 0,
  challengesCompletedCount: 0,
  perfectScoresCount: 0,
  continentsTouched: [],
  locale: 'en',
  tz: 'UTC',
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
});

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
