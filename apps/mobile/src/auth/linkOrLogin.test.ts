import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_PATHS, type User } from '@roamer/shared';

const mmkvStorage = new Map<string, string | boolean>();
vi.mock('../storage/mmkv', () => ({
  mmkv: () => ({
    getString: (k: string) => {
      const v = mmkvStorage.get(k);
      return typeof v === 'string' ? v : undefined;
    },
    getBoolean: (k: string) => {
      const v = mmkvStorage.get(k);
      return typeof v === 'boolean' ? v : undefined;
    },
    set: (k: string, v: string | boolean) => {
      mmkvStorage.set(k, v);
    },
    remove: (k: string) => {
      mmkvStorage.delete(k);
    },
  }),
}));

import { useAuthStore } from '../stores/auth';
import { SECURE_KEYS } from '../storage/keys';
import { ApiError, linkOrLogin } from './linkOrLogin';

function makeSecureStore() {
  const data = new Map<string, string>();
  return {
    store: data,
    impl: {
      getItemAsync: vi.fn(async (k: string) => data.get(k) ?? null),
      setItemAsync: vi.fn(async (k: string, v: string) => {
        data.set(k, v);
      }),
      deleteItemAsync: vi.fn(async (k: string) => {
        data.delete(k);
      }),
    },
  };
}

function jsonResponse(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

const fakeUser = (overrides: Partial<User> = {}): User => ({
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
  createdAt: new Date(),
  updatedAt: new Date(),
  deletedAt: null,
  ...overrides,
});

beforeEach(() => {
  mmkvStorage.clear();
  useAuthStore.setState({ user: null, isAnonymous: false, status: 'loading' });
});

describe('linkOrLogin — anonymous → upgrade', () => {
  it('calls PATCH /auth/upgrade when token + anonymous flag are present', async () => {
    const { impl: secureStore, store: secureData } = makeSecureStore();
    await secureStore.setItemAsync(SECURE_KEYS.authToken, 'anon-jwt');
    useAuthStore.setState({
      user: fakeUser({ authProvider: 'anonymous' }),
      isAnonymous: true,
      status: 'anonymous',
    });

    const fetch = vi.fn(async (input, init) => {
      expect(String(input)).toMatch(AUTH_PATHS.upgrade);
      expect(init?.method).toBe('PATCH');
      expect((init?.headers as Record<string, string>).Authorization).toBe(
        'Bearer anon-jwt',
      );
      return jsonResponse(200, {
        success: true,
        data: { token: 'upgraded-jwt', user: fakeUser({ authProvider: 'google' }) },
      });
    }) as unknown as typeof globalThis.fetch;

    await linkOrLogin(
      { provider: 'google', idToken: 'g-id-token' },
      { secureStore, baseUrl: 'http://t', fetch },
    );

    expect(secureData.get(SECURE_KEYS.authToken)).toBe('upgraded-jwt');
    expect(useAuthStore.getState().isAnonymous).toBe(false);
    expect(useAuthStore.getState().status).toBe('authenticated');
  });
});

describe('linkOrLogin — no token → login', () => {
  it('calls POST /auth/login when no token present', async () => {
    const { impl: secureStore } = makeSecureStore();
    // No token in secure-store, no anonymous flag.

    const fetch = vi.fn(async (input, init) => {
      expect(String(input)).toMatch(AUTH_PATHS.login);
      expect(init?.method).toBe('POST');
      return jsonResponse(200, {
        success: true,
        data: { token: 'login-jwt', user: fakeUser({ authProvider: 'google' }) },
      });
    }) as unknown as typeof globalThis.fetch;

    await linkOrLogin(
      { provider: 'google', idToken: 'g-token' },
      { secureStore, baseUrl: 'http://t', fetch },
    );
    expect(useAuthStore.getState().status).toBe('authenticated');
  });
});

describe('linkOrLogin — token present but already-OAuth → login', () => {
  it('does NOT call upgrade if already authenticated (not anonymous)', async () => {
    const { impl: secureStore } = makeSecureStore();
    await secureStore.setItemAsync(SECURE_KEYS.authToken, 'old-jwt');
    useAuthStore.setState({
      user: fakeUser({ authProvider: 'google' }),
      isAnonymous: false,
      status: 'authenticated',
    });

    const fetch = vi.fn(async (input) => {
      expect(String(input)).toMatch(AUTH_PATHS.login);
      return jsonResponse(200, {
        success: true,
        data: { token: 'fresh-jwt', user: fakeUser() },
      });
    }) as unknown as typeof globalThis.fetch;

    await linkOrLogin(
      { provider: 'google', idToken: 'g' },
      { secureStore, baseUrl: 'http://t', fetch },
    );
  });
});

describe('linkOrLogin — ACCOUNT_ALREADY_LINKED', () => {
  it('throws ApiError with code ACCOUNT_ALREADY_LINKED for UI modal', async () => {
    const { impl: secureStore } = makeSecureStore();
    await secureStore.setItemAsync(SECURE_KEYS.authToken, 'anon-jwt');
    useAuthStore.setState({
      user: fakeUser({ authProvider: 'anonymous' }),
      isAnonymous: true,
      status: 'anonymous',
    });

    const fetch = vi.fn(async () =>
      jsonResponse(409, {
        success: false,
        error: { code: 'ACCOUNT_ALREADY_LINKED', message: 'try sign-in instead' },
      }),
    ) as unknown as typeof globalThis.fetch;

    await expect(
      linkOrLogin(
        { provider: 'google', idToken: 'g' },
        { secureStore, baseUrl: 'http://t', fetch },
      ),
    ).rejects.toBeInstanceOf(ApiError);
    // State unchanged — still anonymous, original token still in secure-store.
    expect(useAuthStore.getState().isAnonymous).toBe(true);
  });
});

describe('linkOrLogin — Apple fullName plumbing', () => {
  it('forwards fullName to /auth/upgrade body', async () => {
    const { impl: secureStore } = makeSecureStore();
    await secureStore.setItemAsync(SECURE_KEYS.authToken, 'anon-jwt');
    useAuthStore.setState({
      user: fakeUser({ authProvider: 'anonymous' }),
      isAnonymous: true,
      status: 'anonymous',
    });

    const fetch = vi.fn(async (input, init) => {
      expect(String(input)).toMatch(AUTH_PATHS.upgrade);
      const body = JSON.parse(String(init?.body));
      expect(body.fullName).toBe('Alice Cooper');
      return jsonResponse(200, {
        success: true,
        data: { token: 't', user: fakeUser({ authProvider: 'apple' }) },
      });
    }) as unknown as typeof globalThis.fetch;

    await linkOrLogin(
      { provider: 'apple', idToken: 'apple-token', fullName: 'Alice Cooper' },
      { secureStore, baseUrl: 'http://t', fetch },
    );
  });
});
