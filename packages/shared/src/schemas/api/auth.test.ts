import { describe, expect, it } from 'vitest';
import {
  AnonymousLoginRequestSchema,
  AuthSuccessDataSchema,
  MeResponseDataSchema,
  OAuthLoginRequestSchema,
  UpgradeRequestSchema,
} from './auth';

const userId = '11111111-2222-3333-4444-555555555555';

describe('AnonymousLoginRequestSchema', () => {
  it('accepts a UUID-shaped deviceId', () => {
    expect(() => AnonymousLoginRequestSchema.parse({ deviceId: userId })).not.toThrow();
  });

  it('accepts other 16+ char ids (e.g. base64 random bytes)', () => {
    expect(() => AnonymousLoginRequestSchema.parse({ deviceId: 'a'.repeat(22) })).not.toThrow();
  });

  it('rejects deviceId shorter than 16 chars', () => {
    expect(() => AnonymousLoginRequestSchema.parse({ deviceId: 'short' })).toThrow();
  });

  it('rejects deviceId longer than 128 chars', () => {
    expect(() => AnonymousLoginRequestSchema.parse({ deviceId: 'a'.repeat(129) })).toThrow();
  });

  it('rejects missing deviceId', () => {
    expect(() => AnonymousLoginRequestSchema.parse({})).toThrow();
  });
});

describe('OAuthLoginRequestSchema', () => {
  it('accepts provider=google with a non-empty idToken', () => {
    expect(() =>
      OAuthLoginRequestSchema.parse({ provider: 'google', idToken: 'fake-token' }),
    ).not.toThrow();
  });

  it('accepts provider=apple', () => {
    expect(() =>
      OAuthLoginRequestSchema.parse({ provider: 'apple', idToken: 'fake' }),
    ).not.toThrow();
  });

  it('rejects provider=anonymous (not an OAuth provider)', () => {
    expect(() =>
      OAuthLoginRequestSchema.parse({ provider: 'anonymous', idToken: 'fake' }),
    ).toThrow();
  });

  it('rejects empty idToken', () => {
    expect(() => OAuthLoginRequestSchema.parse({ provider: 'google', idToken: '' })).toThrow();
  });
});

describe('UpgradeRequestSchema', () => {
  it('accepts a minimal upgrade payload (no fullName)', () => {
    expect(() =>
      UpgradeRequestSchema.parse({ provider: 'google', idToken: 'fake' }),
    ).not.toThrow();
  });

  it('accepts an Apple upgrade with fullName', () => {
    expect(() =>
      UpgradeRequestSchema.parse({
        provider: 'apple',
        idToken: 'fake',
        fullName: 'Alice Smith',
      }),
    ).not.toThrow();
  });

  it('rejects fullName longer than 120 chars', () => {
    expect(() =>
      UpgradeRequestSchema.parse({
        provider: 'apple',
        idToken: 'fake',
        fullName: 'a'.repeat(121),
      }),
    ).toThrow();
  });

  it('rejects empty fullName when provided', () => {
    expect(() =>
      UpgradeRequestSchema.parse({ provider: 'apple', idToken: 'fake', fullName: '' }),
    ).toThrow();
  });
});

describe('AuthSuccessDataSchema', () => {
  it('parses { token, user } where user matches UserSchema', () => {
    const data = {
      token: 'jwt.token.here',
      user: {
        id: userId,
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
      },
    };
    expect(() => AuthSuccessDataSchema.parse(data)).not.toThrow();
  });

  it('rejects empty token', () => {
    expect(() =>
      AuthSuccessDataSchema.parse({ token: '', user: {} as never }),
    ).toThrow();
  });
});

describe('MeResponseDataSchema', () => {
  it('parses { user }', () => {
    const data = {
      user: {
        id: userId,
        authProviderUid: 'uid-1',
        authProvider: 'google',
        email: 'a@b.com',
        username: null,
        displayName: 'Alice',
        avatarUrl: null,
        xpTotal: 50,
        level: 1,
        streakDays: 0,
        streakLastDate: null,
        isPremium: false,
        premiumExpiresAt: null,
        countriesExploredCount: 1,
        challengesCompletedCount: 0,
        perfectScoresCount: 0,
        continentsTouched: ['Africa'],
        locale: 'en',
        tz: 'UTC',
        createdAt: new Date(),
        updatedAt: new Date(),
        deletedAt: null,
      },
    };
    expect(() => MeResponseDataSchema.parse(data)).not.toThrow();
  });
});
