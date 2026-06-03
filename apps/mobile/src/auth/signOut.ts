// Sign-out flow for an anonymous-first app.
//
// There is NO "logged out to nothing" state: every user always has a session
// (anon or real). So signing out does three things and then RE-ESTABLISHES a
// fresh anonymous session in the same tick — rather than relying on the next
// cold launch to bootstrap (the old behaviour, which left the running app in
// a broken `user:null, isAnonymous:false` limbo that still showed "Signed in"
// + Sign out + Delete on the Profile screen).
//
//   1. beginLoading() — AuthGate blocks the now-stale signed-in UI.
//   2. Clear local auth state: JWT (secure-store) + native Google sign-in +
//      cached user (MMKV).
//   3. bootstrapSession() — no token now → POST /auth/anonymous → the store
//      lands on `status:'anonymous'` (or, on total failure, 'unauthenticated'
//      + rethrow, so the splash dismisses and observability sees it).
//
// Apple has no explicit native sign-out (the system manages identity).

import { removePushToken } from '../api/push';
import { getExpoPushTokenIfGranted } from '../lib/expoPushToken';
import { useAuthStore } from '../stores/auth';
import { bootstrapSession, type BootstrapDeps } from './session';
import { signOutFromGoogle } from './google';
import { clearToken, readToken } from './token';
import { clearCachedUser } from './userCache';

/** Best-effort: tell the server to drop this device's push token BEFORE the JWT
 *  is cleared (the DELETE is authenticated), so a streak reminder for the
 *  signed-out user never reaches this device. Never throws — sign-out must
 *  proceed regardless; a lingering token also self-corrects when the next user
 *  signs in here (the upsert reassigns it). */
async function deregisterPush(deps: BootstrapDeps): Promise<void> {
  try {
    const [authToken, expoToken] = await Promise.all([
      readToken(deps.secureStore),
      getExpoPushTokenIfGranted(),
    ]);
    if (authToken && expoToken) await removePushToken(authToken, expoToken, deps);
  } catch {
    // swallow — deregistration is best-effort
  }
}

/** `deps` mirror bootstrapSession's — injectable secure-store / fetch / baseUrl
 *  for tests; production calls `signOut()` with no args. */
export async function signOut(deps: BootstrapDeps = {}): Promise<void> {
  // Block the UI first so the stale signed-in affordances never flash while we
  // tear the session down and rebuild it.
  useAuthStore.getState().beginLoading();
  await deregisterPush(deps); // while the JWT is still valid
  await Promise.all([clearToken(deps.secureStore), signOutFromGoogle()]);
  clearCachedUser();
  // Token is gone → bootstrapSession creates a fresh anonymous identity.
  await bootstrapSession(deps);
}
