import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@wandolo/shared';

vi.mock('./token', () => ({
  readToken: vi.fn(),
  clearToken: vi.fn(),
}));
vi.mock('./userCache', () => ({
  writeCachedUser: vi.fn(),
  clearCachedUser: vi.fn(),
}));
vi.mock('./api', async () => {
  const actual = await vi.importActual<typeof import('./api')>('./api');
  return { ...actual, getMe: vi.fn() };
});
vi.mock('./session', async () => {
  const actual = await vi.importActual<typeof import('./session')>('./session');
  return { ...actual, bootstrapSession: vi.fn(async () => undefined) };
});

import { clearToken, readToken } from './token';
import { clearCachedUser, writeCachedUser } from './userCache';
import { ApiError, getMe } from './api';
import { bootstrapSession } from './session';
import { refreshSession } from './refreshSession';
import { useAuthStore } from '../stores/auth';

function fakeUser(overrides: Partial<User> = {}): User {
  return {
    id: 'u1',
    authProviderUid: 'uid',
    authProvider: 'google',
    email: null,
    username: null,
    displayName: null,
    avatarUrl: null,
    xpTotal: 100,
    level: 2,
    streakDays: 1,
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
    ...overrides,
  };
}

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(bootstrapSession).mockResolvedValue(undefined);
  useAuthStore.setState({ user: null, isAnonymous: false, status: 'loading' });
});

describe('refreshSession', () => {
  it('no-ops when no token is present', async () => {
    vi.mocked(readToken).mockResolvedValue(null);
    await refreshSession();
    expect(getMe).not.toHaveBeenCalled();
    expect(writeCachedUser).not.toHaveBeenCalled();
    expect(clearToken).not.toHaveBeenCalled();
    expect(bootstrapSession).not.toHaveBeenCalled();
  });

  it('updates store + cache on successful /auth/me', async () => {
    vi.mocked(readToken).mockResolvedValue('jwt');
    vi.mocked(getMe).mockResolvedValue({ user: fakeUser() });
    await refreshSession();
    expect(writeCachedUser).toHaveBeenCalledOnce();
    const state = useAuthStore.getState();
    expect(state.status).toBe('authenticated');
    expect(state.user?.xpTotal).toBe(100);
    expect(bootstrapSession).not.toHaveBeenCalled();
  });

  it('flags anonymous when authProvider is anonymous', async () => {
    vi.mocked(readToken).mockResolvedValue('jwt');
    vi.mocked(getMe).mockResolvedValue({ user: fakeUser({ authProvider: 'anonymous' }) });
    await refreshSession();
    expect(useAuthStore.getState().isAnonymous).toBe(true);
  });

  it('AUTH_EXPIRED → flushes session and re-bootstraps', async () => {
    useAuthStore.getState().setUser(fakeUser(), false);
    vi.mocked(readToken).mockResolvedValue('jwt');
    vi.mocked(getMe).mockRejectedValue(new ApiError('AUTH_EXPIRED', 'expired', 401));
    await refreshSession();
    expect(clearToken).toHaveBeenCalledOnce();
    expect(clearCachedUser).toHaveBeenCalledOnce();
    expect(bootstrapSession).toHaveBeenCalledOnce();
    // bootstrapSession is mocked to a no-op — `flushLocalSession` is what
    // leaves the store cleared.
    expect(useAuthStore.getState().user).toBeNull();
  });

  it('AUTH_REQUIRED → flushes session and re-bootstraps', async () => {
    useAuthStore.getState().setUser(fakeUser(), false);
    vi.mocked(readToken).mockResolvedValue('jwt');
    vi.mocked(getMe).mockRejectedValue(new ApiError('AUTH_REQUIRED', 'no auth', 401));
    await refreshSession();
    expect(clearToken).toHaveBeenCalledOnce();
    expect(clearCachedUser).toHaveBeenCalledOnce();
    expect(bootstrapSession).toHaveBeenCalledOnce();
    expect(useAuthStore.getState().user).toBeNull();
  });

  it('store flush completes even when clearToken throws', async () => {
    useAuthStore.getState().setUser(fakeUser(), false);
    vi.mocked(readToken).mockResolvedValue('jwt');
    vi.mocked(getMe).mockRejectedValue(new ApiError('AUTH_EXPIRED', 'expired', 401));
    vi.mocked(clearToken).mockRejectedValue(new Error('secure-store dead'));
    await refreshSession();
    expect(clearCachedUser).toHaveBeenCalledOnce();
    expect(useAuthStore.getState().user).toBeNull();
    expect(bootstrapSession).toHaveBeenCalledOnce();
  });

  it('preserves session on non-auth ApiError (e.g. NETWORK_ERROR)', async () => {
    useAuthStore.getState().setUser(fakeUser(), false);
    vi.mocked(readToken).mockResolvedValue('jwt');
    vi.mocked(getMe).mockRejectedValue(new ApiError('NETWORK_ERROR', 'offline', 0));
    await refreshSession();
    expect(clearToken).not.toHaveBeenCalled();
    expect(clearCachedUser).not.toHaveBeenCalled();
    expect(bootstrapSession).not.toHaveBeenCalled();
    expect(useAuthStore.getState().status).toBe('authenticated');
  });

  it('rethrows non-ApiError so observability sees it', async () => {
    vi.mocked(readToken).mockResolvedValue('jwt');
    vi.mocked(getMe).mockRejectedValue(new Error('boom'));
    await expect(refreshSession()).rejects.toThrow('boom');
    expect(clearToken).not.toHaveBeenCalled();
    expect(bootstrapSession).not.toHaveBeenCalled();
  });
});
