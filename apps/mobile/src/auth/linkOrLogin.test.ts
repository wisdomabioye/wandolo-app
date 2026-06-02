import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_PATHS } from '@wandolo/shared';
import { fakeUser } from '../__tests__/fixtures/user';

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

describe('linkOrLogin — ACCOUNT_ALREADY_LINKED falls back to login', () => {
  it('upgrade 409 → POST /auth/login signs into the existing account', async () => {
    const { impl: secureStore, store: secureData } = makeSecureStore();
    await secureStore.setItemAsync(SECURE_KEYS.authToken, 'anon-jwt');
    useAuthStore.setState({
      user: fakeUser({ authProvider: 'anonymous' }),
      isAnonymous: true,
      status: 'anonymous',
    });

    const urls: string[] = [];
    const fetch = vi.fn(async (input, init) => {
      const url = String(input);
      urls.push(url);
      if (init?.method === 'PATCH') {
        // /auth/upgrade → already linked to another account.
        expect(url).toMatch(AUTH_PATHS.upgrade);
        return jsonResponse(409, {
          success: false,
          error: { code: 'ACCOUNT_ALREADY_LINKED', message: 'sign in instead' },
        });
      }
      if (url.includes(AUTH_PATHS.merge)) {
        // Fallback then merges the anon progress into the existing account.
        return jsonResponse(200, {
          success: true,
          data: { user: fakeUser({ id: 'existing', authProvider: 'google' }) },
        });
      }
      // Fallback /auth/login → existing account.
      expect(url).toMatch(AUTH_PATHS.login);
      return jsonResponse(200, {
        success: true,
        data: {
          token: 'existing-jwt',
          user: fakeUser({ id: 'existing', authProvider: 'google' }),
        },
      });
    }) as unknown as typeof globalThis.fetch;

    await linkOrLogin(
      { provider: 'google', idToken: 'g' },
      { secureStore, baseUrl: 'http://t', fetch },
    );

    // Upgrade → login → merge the abandoned anon session into the account.
    expect(urls.some((u) => u.includes(AUTH_PATHS.login))).toBe(true);
    expect(urls.some((u) => u.includes(AUTH_PATHS.merge))).toBe(true);
    expect(useAuthStore.getState().status).toBe('authenticated');
    expect(useAuthStore.getState().isAnonymous).toBe(false);
    expect(useAuthStore.getState().user?.id).toBe('existing');
    expect(secureData.get(SECURE_KEYS.authToken)).toBe('existing-jwt');
  });

  it('retries the merge after a transient failure, then succeeds', async () => {
    const { impl: secureStore, store: secureData } = makeSecureStore();
    await secureStore.setItemAsync(SECURE_KEYS.authToken, 'anon-jwt');
    useAuthStore.setState({
      user: fakeUser({ authProvider: 'anonymous' }),
      isAnonymous: true,
      status: 'anonymous',
    });

    let mergeCalls = 0;
    const fetch = vi.fn(async (input, init) => {
      const url = String(input);
      if (init?.method === 'PATCH') {
        return jsonResponse(409, {
          success: false,
          error: { code: 'ACCOUNT_ALREADY_LINKED', message: 'x' },
        });
      }
      if (url.includes(AUTH_PATHS.merge)) {
        mergeCalls += 1;
        if (mergeCalls === 1) {
          return jsonResponse(500, {
            success: false,
            error: { code: 'INTERNAL_ERROR', message: 'transient' },
          });
        }
        return jsonResponse(200, {
          success: true,
          data: { user: fakeUser({ id: 'existing', authProvider: 'google' }) },
        });
      }
      return jsonResponse(200, {
        success: true,
        data: { token: 'existing-jwt', user: fakeUser({ id: 'existing', authProvider: 'google' }) },
      });
    }) as unknown as typeof globalThis.fetch;

    await linkOrLogin(
      { provider: 'google', idToken: 'g' },
      { secureStore, baseUrl: 'http://t', fetch, mergeBackoffMs: 0 },
    );

    expect(mergeCalls).toBe(2); // failed once → retried → succeeded
    expect(useAuthStore.getState().status).toBe('authenticated');
    expect(useAuthStore.getState().user?.id).toBe('existing');
    expect(secureData.get(SECURE_KEYS.authToken)).toBe('existing-jwt');
  });

  it('signs in anyway when every merge attempt fails (bounded retries exhausted)', async () => {
    const { impl: secureStore, store: secureData } = makeSecureStore();
    await secureStore.setItemAsync(SECURE_KEYS.authToken, 'anon-jwt');
    useAuthStore.setState({
      user: fakeUser({ authProvider: 'anonymous' }),
      isAnonymous: true,
      status: 'anonymous',
    });

    let mergeCalls = 0;
    const fetch = vi.fn(async (input, init) => {
      const url = String(input);
      if (init?.method === 'PATCH') {
        return jsonResponse(409, {
          success: false,
          error: { code: 'ACCOUNT_ALREADY_LINKED', message: 'x' },
        });
      }
      if (url.includes(AUTH_PATHS.merge)) {
        mergeCalls += 1;
        return jsonResponse(500, {
          success: false,
          error: { code: 'INTERNAL_ERROR', message: 'down' },
        });
      }
      return jsonResponse(200, {
        success: true,
        data: { token: 'existing-jwt', user: fakeUser({ id: 'existing', authProvider: 'google' }) },
      });
    }) as unknown as typeof globalThis.fetch;

    await linkOrLogin(
      { provider: 'google', idToken: 'g' },
      { secureStore, baseUrl: 'http://t', fetch, mergeAttempts: 3, mergeBackoffMs: 0 },
    );

    expect(mergeCalls).toBe(3); // all attempts used, then gave up
    // Sign-in still succeeded with the logged-in account.
    expect(useAuthStore.getState().status).toBe('authenticated');
    expect(useAuthStore.getState().user?.id).toBe('existing');
    expect(secureData.get(SECURE_KEYS.authToken)).toBe('existing-jwt');
  });

  it('re-throws a non-ALREADY_LINKED upgrade error (no login fallback)', async () => {
    const { impl: secureStore } = makeSecureStore();
    await secureStore.setItemAsync(SECURE_KEYS.authToken, 'anon-jwt');
    useAuthStore.setState({
      user: fakeUser({ authProvider: 'anonymous' }),
      isAnonymous: true,
      status: 'anonymous',
    });

    let calls = 0;
    const fetch = vi.fn(async () => {
      calls++;
      return jsonResponse(401, {
        success: false,
        error: { code: 'AUTH_EXPIRED', message: 'expired' },
      });
    }) as unknown as typeof globalThis.fetch;

    await expect(
      linkOrLogin(
        { provider: 'google', idToken: 'g' },
        { secureStore, baseUrl: 'http://t', fetch },
      ),
    ).rejects.toBeInstanceOf(ApiError);
    // No login fallback — only the single upgrade attempt; still anonymous.
    expect(calls).toBe(1);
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
