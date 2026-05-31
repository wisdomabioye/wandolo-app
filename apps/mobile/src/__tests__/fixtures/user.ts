// Shared `User` fixture for tests. Single source so adding/removing fields
// on `UserSchema` only requires updating this file once.

import type { User } from '@wandolo/shared';

export const fakeUser = (overrides: Partial<User> = {}): User => ({
  id: 'u1',
  authProviderUid: 'p-uid',
  authProvider: 'google',
  email: 'a@b.com',
  username: null,
  displayName: 'A',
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
  createdAt: new Date('2026-01-01T00:00:00.000Z'),
  updatedAt: new Date('2026-01-01T00:00:00.000Z'),
  deletedAt: null,
  ...overrides,
});
