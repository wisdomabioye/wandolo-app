import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { User } from '@wandolo/shared';

const storage = new Map<string, string | boolean>();
vi.mock('../storage/mmkv', () => ({
  mmkv: () => ({
    getString: (k: string) => {
      const v = storage.get(k);
      return typeof v === 'string' ? v : undefined;
    },
    getBoolean: (k: string) => {
      const v = storage.get(k);
      return typeof v === 'boolean' ? v : undefined;
    },
    set: (k: string, v: string | boolean) => {
      storage.set(k, v);
    },
    remove: (k: string) => {
      storage.delete(k);
    },
  }),
}));

import { clearCachedUser, readCachedUser, writeCachedUser } from './userCache';
import { MMKV_KEYS } from '../storage/keys';

const fakeUser = (): User => ({
  id: '11111111-2222-3333-4444-555555555555',
  authProviderUid: 'uid',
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

beforeEach(() => {
  storage.clear();
});

describe('userCache', () => {
  it('returns null when no cached user', () => {
    expect(readCachedUser()).toBeNull();
  });

  it('writeCachedUser persists to MMKV under the expected keys', () => {
    const u = fakeUser();
    writeCachedUser(u, true);
    expect(typeof storage.get(MMKV_KEYS.authUser)).toBe('string');
    expect(storage.get(MMKV_KEYS.authIsAnonymous)).toBe(true);
  });

  it('readCachedUser round-trips', () => {
    const u = fakeUser();
    writeCachedUser(u, false);
    const cached = readCachedUser();
    expect(cached).not.toBeNull();
    expect(cached!.user.id).toBe(u.id);
    expect(cached!.isAnonymous).toBe(false);
  });

  it('readCachedUser defaults isAnonymous to false when boolean missing', () => {
    storage.set(MMKV_KEYS.authUser, JSON.stringify(fakeUser()));
    const cached = readCachedUser();
    expect(cached!.isAnonymous).toBe(false);
  });

  it('readCachedUser returns null on corrupt JSON', () => {
    storage.set(MMKV_KEYS.authUser, 'this is not json');
    expect(readCachedUser()).toBeNull();
  });

  it('clearCachedUser removes both keys', () => {
    writeCachedUser(fakeUser(), true);
    clearCachedUser();
    expect(storage.has(MMKV_KEYS.authUser)).toBe(false);
    expect(storage.has(MMKV_KEYS.authIsAnonymous)).toBe(false);
  });
});
