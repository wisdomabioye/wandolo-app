// signOut() tests. The key behaviour: signing out is NOT "log out to
// nothing" — it tears down the session and immediately re-bootstraps a fresh
// ANONYMOUS one, so the store never sticks in the broken `user:null,
// isAnonymous:false` limbo that surfaced stale "Signed in" + Sign out rows.

import { beforeEach, describe, expect, it, vi } from 'vitest';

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

// Native Google module — no-op the native sign-out so we can assert it ran.
vi.mock('./google', () => ({ signOutFromGoogle: vi.fn(async () => {}) }));

// No device token by default (matches simulator/no-permission); a test overrides
// it to exercise the deregistration call.
vi.mock('../lib/expoPushToken', () => ({ getExpoPushTokenIfGranted: vi.fn(async () => null) }));

import { MMKV_KEYS, SECURE_KEYS } from '../storage/keys';
import { useAuthStore } from '../stores/auth';
import { fakeUser } from '../__tests__/fixtures/user';
import { ApiError } from './api';
import { signOutFromGoogle } from './google';
import { getExpoPushTokenIfGranted } from '../lib/expoPushToken';
import { signOut } from './signOut';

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

beforeEach(() => {
  mmkvStorage.clear();
  vi.clearAllMocks();
  // Start from a real (signed-in) Google session.
  useAuthStore.setState({
    user: fakeUser({ authProvider: 'google' }),
    isAnonymous: false,
    status: 'authenticated',
  });
});

describe('signOut — re-establishes a fresh anonymous session', () => {
  it('clears token + Google + cache, then POSTs /auth/anonymous → anonymous', async () => {
    const { impl: secureStore, store: secureData } = makeSecureStore();
    // Old signed-in token + cached user present before sign-out.
    await secureStore.setItemAsync(SECURE_KEYS.authToken, 'old-google-jwt');
    mmkvStorage.set(MMKV_KEYS.authUser, JSON.stringify(fakeUser({ authProvider: 'google' })));
    mmkvStorage.set(MMKV_KEYS.authIsAnonymous, false);

    const anon = fakeUser({ id: 'anon-1', authProvider: 'anonymous', email: null, displayName: null });
    const fetch = vi.fn(async () =>
      jsonResponse(200, { success: true, data: { token: 'jwt-anon', user: anon } }),
    ) as unknown as typeof globalThis.fetch;

    await signOut({ secureStore, baseUrl: 'http://t', fetch });

    // Native Google sign-out fired.
    expect(signOutFromGoogle).toHaveBeenCalledTimes(1);
    // Store resolved to a fresh anonymous identity — never left in limbo.
    expect(useAuthStore.getState().status).toBe('anonymous');
    expect(useAuthStore.getState().isAnonymous).toBe(true);
    expect(useAuthStore.getState().user?.id).toBe('anon-1');
    // Old token replaced by the anonymous one.
    expect(secureData.get(SECURE_KEYS.authToken)).toBe('jwt-anon');
    // Cache reflects the anonymous user.
    expect(mmkvStorage.get(MMKV_KEYS.authIsAnonymous)).toBe(true);
    expect(JSON.parse(mmkvStorage.get(MMKV_KEYS.authUser) as string).id).toBe('anon-1');
  });

  it('deregisters this device’s push token (DELETE) while the JWT is still valid', async () => {
    const { impl: secureStore } = makeSecureStore();
    await secureStore.setItemAsync(SECURE_KEYS.authToken, 'old-google-jwt');
    vi.mocked(getExpoPushTokenIfGranted).mockResolvedValueOnce('ExponentPushToken[dev]');

    const anon = fakeUser({ id: 'anon-1', authProvider: 'anonymous', email: null, displayName: null });
    const fetch = vi.fn(async () =>
      jsonResponse(200, { success: true, data: { token: 'jwt-anon', user: anon } }),
    ) as unknown as typeof globalThis.fetch;

    await signOut({ secureStore, baseUrl: 'http://t', fetch });

    const calls = (fetch as unknown as { mock: { calls: [string, { method?: string }][] } }).mock.calls;
    const del = calls.find(([, init]) => init?.method === 'DELETE');
    expect(del).toBeDefined();
    expect(del![0]).toContain('/push/tokens');
    // Sign-out still completes normally afterward.
    expect(useAuthStore.getState().status).toBe('anonymous');
  });
});

describe('signOut — total failure surfaces, never sticks on loading', () => {
  it('rejects and lands status="unauthenticated" when /anonymous fails', async () => {
    const { impl: secureStore } = makeSecureStore();
    await secureStore.setItemAsync(SECURE_KEYS.authToken, 'old-google-jwt');
    const fetch = vi.fn(async () => {
      throw new Error('offline');
    }) as unknown as typeof globalThis.fetch;

    await expect(signOut({ secureStore, baseUrl: 'http://t', fetch })).rejects.toBeInstanceOf(
      ApiError,
    );
    // bootstrapSession's failure path resolves the store (so the splash can
    // dismiss) — not left on 'loading'.
    expect(useAuthStore.getState().status).toBe('unauthenticated');
    expect(useAuthStore.getState().user).toBeNull();
    expect(signOutFromGoogle).toHaveBeenCalledTimes(1);
  });
});
