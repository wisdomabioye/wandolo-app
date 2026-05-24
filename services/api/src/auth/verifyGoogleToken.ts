// Google ID token verification. Per ADR-0002:
//   - Use `google-auth-library`'s `verifyIdToken({ idToken, audience })`
//     so the audience claim is checked against our own client IDs.
//   - The 5star reference uses plain `fetch tokeninfo` which skips the
//     audience check — see ADR-0002 §"Deliberate deviation from the 5star
//     reference" for the security rationale.
//
// Dependency-injected: `client` defaults to a shared OAuth2Client, but
// tests can pass a stub to avoid network/credentials.

import { OAuth2Client, type LoginTicket } from 'google-auth-library';
import { requireGoogleClientIds } from '../config/env.js';

export interface GoogleIdentity {
  /** Stable Google user id. Stored in users.authProviderUid. */
  sub: string;
  email: string;
  emailVerified: boolean;
  name: string | null;
  picture: string | null;
}

/** A minimal verifier shape so tests can pass a stub. */
export interface OAuth2VerifierLike {
  verifyIdToken(args: { idToken: string; audience: string | string[] }): Promise<LoginTicket>;
}

let sharedClient: OAuth2Client | null = null;
function defaultClient(): OAuth2VerifierLike {
  if (!sharedClient) sharedClient = new OAuth2Client();
  return sharedClient;
}

/**
 * Verify a Google ID token and return the user identity. Throws on
 * invalid signature, expired token, or audience mismatch.
 *
 * Audience = all three of our client IDs (iOS + Android + Web) so any
 * platform-issued token is accepted.
 */
export async function verifyGoogleToken(
  idToken: string,
  client: OAuth2VerifierLike = defaultClient(),
): Promise<GoogleIdentity> {
  const { iosClientId, androidClientId, webClientId } = requireGoogleClientIds();
  const ticket = await client.verifyIdToken({
    idToken,
    audience: [iosClientId, androidClientId, webClientId],
  });
  const payload = ticket.getPayload();
  if (!payload) {
    throw new Error('Google ID token has no payload');
  }
  if (!payload.sub) {
    throw new Error('Google ID token missing sub claim');
  }
  if (!payload.email) {
    throw new Error('Google ID token missing email claim');
  }
  return {
    sub: payload.sub,
    email: payload.email,
    emailVerified: payload.email_verified === true,
    name: payload.name ?? null,
    picture: payload.picture ?? null,
  };
}

/** Test-only — reset the cached shared client (e.g. after env changes). */
export function _resetSharedClient(): void {
  sharedClient = null;
}
