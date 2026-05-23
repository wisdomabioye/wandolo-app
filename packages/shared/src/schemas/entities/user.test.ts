import { describe, it, expect } from 'vitest';
import { UserSchema, NewUserSchema } from './user';

const validFull = {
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
  continentsTouched: [] as string[],
  locale: 'en',
  tz: 'UTC',
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
};

describe('UserSchema', () => {
  it('parses a valid full row', () => {
    expect(() => UserSchema.parse(validFull)).not.toThrow();
  });

  it('rejects non-uuid id', () => {
    expect(() =>
      UserSchema.parse({ ...validFull, id: 'not-a-uuid' }),
    ).toThrow();
  });

  it('rejects missing required field (authProviderUid)', () => {
    const { authProviderUid: _drop, ...rest } = validFull;
    expect(() => UserSchema.parse(rest)).toThrow();
  });

  it('accepts nullable email = null', () => {
    expect(() =>
      UserSchema.parse({ ...validFull, email: null }),
    ).not.toThrow();
  });

  it('rejects wrong type on counter', () => {
    expect(() =>
      UserSchema.parse({ ...validFull, xpTotal: '0' as never }),
    ).toThrow();
  });

  it('round-trip parse stable', () => {
    const once = UserSchema.parse(validFull);
    expect(UserSchema.parse(once)).toEqual(once);
  });
});

describe('NewUserSchema', () => {
  it('accepts insert with only authProviderUid (everything else defaulted)', () => {
    expect(() =>
      NewUserSchema.parse({ authProviderUid: 'uid-2' }),
    ).not.toThrow();
  });

  it('still requires authProviderUid', () => {
    expect(() => NewUserSchema.parse({})).toThrow();
  });
});
