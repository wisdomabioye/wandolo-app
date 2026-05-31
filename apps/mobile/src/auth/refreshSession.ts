// Foreground session refresh (F-16). Pure logic — caller decides when to
// fire (typically on AppState 'active' transitions). On token failure the
// caller surfaces the error to Sentry (O-03).

import type { ErrorCode } from '@wandolo/shared';
import { useAuthStore } from '../stores/auth';
import { bootstrapSession } from './session';
import { clearToken, readToken } from './token';
import { clearCachedUser, writeCachedUser } from './userCache';
import { ApiError, getMe, type ApiClientOptions } from './api';

/** Error codes that mean the token is no longer valid — caller must re-auth.
 *  `satisfies` keeps each entry compile-time-checked against `ErrorCode`
 *  without forcing the array element type to be the full union (which would
 *  let `'NETWORK_ERROR'` membership-checks shut down by accident below). */
const TOKEN_REJECTED_CODES = ['AUTH_EXPIRED', 'AUTH_REQUIRED'] as const satisfies readonly ErrorCode[];

/** Best-effort local-session flush. Order is token → cache → store so a
 *  partial failure (e.g., SecureStore I/O error) still strips the in-memory
 *  pieces a subsequent bootstrap can rely on. Each step is independently
 *  guarded so one failure doesn't skip the rest. */
async function flushLocalSession(): Promise<void> {
  try {
    await clearToken();
  } catch {
    // SecureStore failures here are rare and non-fatal — stale token will
    // 401 again on the next request, triggering this path once more.
  }
  try {
    clearCachedUser();
  } catch {
    // MMKV write failure is similarly non-fatal.
  }
  useAuthStore.getState().clear();
}

/** Re-validate the JWT against /auth/me and refresh the auth store + cache. */
export async function refreshSession(opts: ApiClientOptions = {}): Promise<void> {
  const token = await readToken();
  if (!token) return; // nothing to refresh — bootstrap handles cold start
  try {
    const { user } = await getMe(token, opts);
    const isAnonymous = user.authProvider === 'anonymous';
    writeCachedUser(user, isAnonymous);
    useAuthStore.getState().setUser(user, isAnonymous);
  } catch (err) {
    if (!(err instanceof ApiError)) throw err;
    // Network / 5xx → user keeps their cached profile; we don't degrade UI.
    if (!(TOKEN_REJECTED_CODES as readonly string[]).includes(err.code)) return;
    // Server explicitly rejected the token. Two steps:
    //   1. Flush the local session so the bad token can't be reused.
    //   2. Re-run the bootstrap flow — without this, the user lingers in an
    //      `unauthenticated` state with no automatic recovery (AuthGate only
    //      bootstraps once on mount). Bootstrap will fall through to
    //      POST /auth/anonymous and seed a fresh session.
    //
    // CAVEAT: this transparently re-anons users who were previously signed
    // in via Google/Apple — they silently land on a new anonymous identity
    // until they re-sign-in. Matches `session.ts:bootstrapSession()`
    // cold-start behavior since C-05; product fix (sign-in prompt on
    // non-anon expiry) belongs in a later phase.
    await flushLocalSession();
    await bootstrapSession(opts);
  }
}
