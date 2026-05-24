// Session bootstrap. Per ADR-0002 + `08-ONBOARDING.md §4 / §6`.
//
// Flow:
//   1. Read cached user + token. If both present, optimistically populate
//      the auth store (UI can render immediately).
//   2. Validate the token via GET /auth/me. On success, update cache with
//      fresh row. On AUTH_EXPIRED/AUTH_REQUIRED, fall through to anonymous.
//   3. If no token (cold install) or step 2 failed, POST /auth/anonymous
//      with the stable device id. Store the returned token + user.
//
// Result: by the time the splash overlay dismisses, `useAuthStore.status`
// is `'authenticated' | 'anonymous'` (never `'loading'`).

import { useAuthStore } from '../stores/auth';
import { getOrCreateDeviceId } from './deviceId';
import { clearToken, readToken, writeToken } from './token';
import { clearCachedUser, readCachedUser, writeCachedUser } from './userCache';
import { ApiError, getMe, postAnonymous, type ApiClientOptions } from './api';

export interface BootstrapDeps extends ApiClientOptions {
  /** Inject a secure-store impl for tests; defaults to expo-secure-store. */
  secureStore?: Parameters<typeof readToken>[0];
}

/**
 * Run the bootstrap flow once on app launch. Idempotent + safe to retry.
 * On total failure (both /me and /anonymous reject), sets `useAuthStore`
 * to `unauthenticated` so the splash can dismiss, then re-throws so
 * observability (Sentry — O-03) sees the error.
 */
export async function bootstrapSession(deps: BootstrapDeps = {}): Promise<void> {
  try {
    await runBootstrap(deps);
  } catch (err) {
    useAuthStore.getState().clear();
    throw err;
  }
}

async function runBootstrap(deps: BootstrapDeps): Promise<void> {
  const { secureStore, ...apiOpts } = deps;
  const cached = readCachedUser();
  if (cached) {
    // Optimistic: paint with the cached user immediately. Token check below
    // either confirms or replaces it.
    useAuthStore.getState().setUser(cached.user, cached.isAnonymous);
  }

  const token = await readToken(secureStore);
  if (token) {
    try {
      const { user } = await getMe(token, apiOpts);
      // Cache may have flipped isAnonymous client-side after upgrade; trust
      // the server's user.authProvider to derive the flag.
      const isAnonymous = user.authProvider === 'anonymous';
      writeCachedUser(user, isAnonymous);
      useAuthStore.getState().setUser(user, isAnonymous);
      return;
    } catch (err) {
      // Expected: AUTH_EXPIRED / AUTH_REQUIRED after the JWT's 30-day window.
      // Fall through to anonymous bootstrap. Other errors (NETWORK_ERROR, 5xx)
      // also fall through — better than blocking the app on first launch.
      if (err instanceof ApiError) {
        await clearToken(secureStore);
        clearCachedUser();
      } else {
        throw err;
      }
    }
  }

  // No token or token rejected — start a fresh anonymous session.
  const deviceId = await getOrCreateDeviceId(secureStore);
  const { token: freshToken, user } = await postAnonymous({ deviceId }, apiOpts);
  await writeToken(freshToken, secureStore);
  writeCachedUser(user, true);
  useAuthStore.getState().setUser(user, true);
}
