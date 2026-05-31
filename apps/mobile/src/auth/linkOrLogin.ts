// Orchestrator: turn a provider's ID token into a Wandolo session.
// Provider-agnostic — Google (C-06) and Apple (C-07) both delegate here.
//
// Decision tree:
//   - If we have a current anonymous JWT → PATCH /auth/upgrade (preserves user.id)
//   - Otherwise → POST /auth/login (find-or-create by provider sub)
//
// On success, persists the new token + cached user + updates the auth store.
// On ACCOUNT_ALREADY_LINKED, throws so the UI can render the "sign in
// instead?" modal per `08-ONBOARDING §5`.

import type { OAuthProvider } from '@wandolo/shared';
import { useAuthStore } from '../stores/auth';
import { ApiError, patchUpgrade, postLogin, type ApiClientOptions } from './api';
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

  const { token, user } =
    currentToken && currentlyAnonymous
      ? await patchUpgrade(
          currentToken,
          { provider: input.provider, idToken: input.idToken, fullName: input.fullName },
          apiOpts,
        )
      : await postLogin({ provider: input.provider, idToken: input.idToken }, apiOpts);

  await writeToken(token, secureStore);
  const isAnonymous = user.authProvider === 'anonymous';
  writeCachedUser(user, isAnonymous);
  useAuthStore.getState().setUser(user, isAnonymous);
}

/** Re-export so callers handling ACCOUNT_ALREADY_LINKED can `instanceof`-check. */
export { ApiError };
