// Provider-switching wrapper around the per-provider verify functions.
// One place where /auth/login + /auth/upgrade both delegate, so the
// provider-handling logic lives in exactly one file.

import type { OAuthProvider } from '@wandolo/shared';
import { verifyGoogleToken, type OAuth2VerifierLike } from '../../auth/verifyGoogleToken.js';
import { verifyAppleToken } from '../../auth/verifyAppleToken.js';

/** Shape returned regardless of provider — what routes need to make a user row. */
export interface OAuthIdentity {
  /** users.authProviderUid (the provider's stable user id). */
  providerUid: string;
  /** users.email — verified email if available, else null. */
  email: string | null;
  /** users.displayName candidate — provider-supplied name (Google `name`,
   *  Apple's first-time `fullName` which the route layer plumbs separately). */
  displayName: string | null;
  /** users.avatarUrl candidate — Google's `picture` if present. Apple sends none. */
  avatarUrl: string | null;
}

/** Optional dep-injection for tests. Production passes nothing. */
export interface VerifyDeps {
  google?: OAuth2VerifierLike;
  apple?: Parameters<typeof verifyAppleToken>[1];
}

export async function verifyOAuthIdToken(
  provider: OAuthProvider,
  idToken: string,
  deps: VerifyDeps = {},
): Promise<OAuthIdentity> {
  if (provider === 'google') {
    const g = await verifyGoogleToken(idToken, deps.google);
    return {
      providerUid: g.sub,
      email: g.emailVerified ? g.email : null,
      displayName: g.name,
      avatarUrl: g.picture,
    };
  }
  // 'apple'
  const a = await verifyAppleToken(idToken, deps.apple);
  return {
    providerUid: a.sub,
    email: a.emailVerified ? a.email : null,
    displayName: null, // Apple doesn't include name in the token (one-shot via mobile)
    avatarUrl: null,
  };
}
