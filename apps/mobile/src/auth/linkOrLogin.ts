// Orchestrator: turn a provider's ID token into a Wandolo session.
// Provider-agnostic — Google (C-06) and Apple (C-07) both delegate here.
//
// Decision tree:
//   - If we have a current anonymous JWT → PATCH /auth/upgrade (preserves user.id)
//   - Otherwise → POST /auth/login (find-or-create by provider sub)
//
// Fallback: if the upgrade fails with ACCOUNT_ALREADY_LINKED — the OAuth
// identity already belongs to a *different* Wandolo account — we don't
// dead-end. The user's intent is to sign in, and the server literally says
// "Sign in instead", so we POST /auth/login to log them into that existing
// account. Trade-off: the throwaway anonymous row's progress is NOT merged
// into the existing account (merging two populated accounts isn't supported).
// For the common case (returning user, fresh anon) there is nothing to lose.
//
// On success, persists the new token + cached user + updates the auth store.

import type { OAuthProvider, User } from '@wandolo/shared';
import { useAuthStore } from '../stores/auth';
import { ApiError, patchUpgrade, postLogin, postMerge, type ApiClientOptions } from './api';
import { readToken, writeToken } from './token';
import { writeCachedUser } from './userCache';

export interface LinkOrLoginInput {
  provider: OAuthProvider;
  idToken: string;
  /** Apple's first-time `fullName` — forwarded as-is on /auth/upgrade. */
  fullName?: string;
}

export interface LinkOrLoginDeps extends ApiClientOptions {
  secureStore?: Parameters<typeof readToken>[0];
}

export async function linkOrLogin(
  input: LinkOrLoginInput,
  deps: LinkOrLoginDeps = {},
): Promise<void> {
  const { secureStore, ...apiOpts } = deps;
  const currentToken = await readToken(secureStore);
  const currentlyAnonymous = useAuthStore.getState().isAnonymous;

  const login = () =>
    postLogin({ provider: input.provider, idToken: input.idToken }, apiOpts);

  let token: string;
  let user: User;
  if (currentToken && currentlyAnonymous) {
    try {
      ({ token, user } = await patchUpgrade(
        currentToken,
        { provider: input.provider, idToken: input.idToken, fullName: input.fullName },
        apiOpts,
      ));
    } catch (err) {
      // Already linked to another account → log into that account instead of
      // dead-ending. Any other error propagates unchanged.
      if (err instanceof ApiError && err.code === 'ACCOUNT_ALREADY_LINKED') {
        ({ token, user } = await login());
        // Fold the abandoned anon session's progress into the account we just
        // logged into — otherwise those countries re-award XP on revisit.
        // Best-effort: sign-in must still succeed if the merge fails.
        try {
          const merged = await postMerge(token, { anonymousToken: currentToken }, apiOpts);
          user = merged.user;
        } catch {
          // swallow — the user is signed in; merge can be retried later
        }
      } else {
        throw err;
      }
    }
  } else {
    ({ token, user } = await login());
  }

  await writeToken(token, secureStore);
  const isAnonymous = user.authProvider === 'anonymous';
  writeCachedUser(user, isAnonymous);
  useAuthStore.getState().setUser(user, isAnonymous);
}

/** Re-export so callers handling ACCOUNT_ALREADY_LINKED can `instanceof`-check. */
export { ApiError };
