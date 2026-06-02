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
// "Sign in instead", so we POST /auth/login to log into that existing account,
// then POST /auth/merge to fold the anonymous session's progress into it (else
// those countries re-award XP on revisit). The merge is idempotent, so we retry
// it a few times; if every attempt fails the sign-in STILL succeeds and only
// that one anon session's progress stays split (rare — it's a single request
// right after a successful login).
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
  /** Bounded retry for the post-login progress merge. Overridable for tests
   *  (set `mergeBackoffMs: 0` to avoid real waits). */
  mergeAttempts?: number;
  mergeBackoffMs?: number;
}

const MERGE_ATTEMPTS_DEFAULT = 3;
const MERGE_BACKOFF_MS_DEFAULT = 400;

const sleep = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** POST /auth/merge with bounded exponential backoff. Returns the updated user,
 *  or null if every attempt failed (sign-in proceeds regardless). The endpoint
 *  is idempotent, so a retry after a lost-response success is a safe no-op. */
async function mergeWithRetry(
  token: string,
  anonymousToken: string,
  apiOpts: ApiClientOptions,
  attempts: number,
  backoffMs: number,
): Promise<User | null> {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const merged = await postMerge(token, { anonymousToken }, apiOpts);
      return merged.user;
    } catch {
      if (attempt < attempts && backoffMs > 0) await sleep(backoffMs * attempt);
    }
  }
  return null;
}

export async function linkOrLogin(
  input: LinkOrLoginInput,
  deps: LinkOrLoginDeps = {},
): Promise<void> {
  const {
    secureStore,
    mergeAttempts = MERGE_ATTEMPTS_DEFAULT,
    mergeBackoffMs = MERGE_BACKOFF_MS_DEFAULT,
    ...apiOpts
  } = deps;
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
        // Retried (idempotent); if it ultimately fails the sign-in still
        // succeeds and only this one anon session stays unmerged.
        const merged = await mergeWithRetry(
          token,
          currentToken,
          apiOpts,
          mergeAttempts,
          mergeBackoffMs,
        );
        if (merged) user = merged;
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
