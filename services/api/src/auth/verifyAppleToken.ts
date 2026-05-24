// Apple Sign In ID token verification. Per ADR-0002:
//   - JWKS at https://appleid.apple.com/auth/keys (RS256)
//   - Explicitly assert iss=https://appleid.apple.com AND aud=<APPLE_SERVICE_ID>
//     after the signature check (jose only checks signature against JWKS;
//     issuer/audience must be enforced separately).
//
// Dependency-injected: callers may pass a `keyResolver` so tests can sign
// fake Apple tokens with an ephemeral key + provide a matching key set.

import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose';
import { requireAppleConfig } from '../config/env.js';

/** Apple's documented issuer. Vendor-side constant, not ours to change. */
const APPLE_ISSUER = 'https://appleid.apple.com';

/** Apple's JWKS endpoint. Vendor-side constant. */
const APPLE_JWKS_URL = new URL('https://appleid.apple.com/auth/keys');

export interface AppleIdentity {
  /** Stable Apple user id. Stored in users.authProviderUid. */
  sub: string;
  /** May be a `@privaterelay.appleid.com` address — store as-is per ADR-0002. */
  email: string | null;
  emailVerified: boolean;
  /** Apple does NOT include name in the token; mobile captures from the
   * first sign-in event and POSTs it separately. */
}

/**
 * jose key-resolver signature. We accept the function-shape so tests can
 * substitute a static key without a network round-trip.
 */
export type AppleKeyResolver = Parameters<typeof jwtVerify>[1];

let sharedKeySet: AppleKeyResolver | null = null;
function defaultKeyResolver(): AppleKeyResolver {
  if (!sharedKeySet) {
    sharedKeySet = createRemoteJWKSet(APPLE_JWKS_URL);
  }
  return sharedKeySet;
}

/**
 * Verify an Apple ID token. Throws on bad signature, expired, wrong issuer,
 * or wrong audience.
 */
export async function verifyAppleToken(
  idToken: string,
  keyResolver: AppleKeyResolver = defaultKeyResolver(),
): Promise<AppleIdentity> {
  const { serviceId } = requireAppleConfig();
  const { payload } = await jwtVerify(idToken, keyResolver, {
    issuer: APPLE_ISSUER,
    audience: serviceId,
    algorithms: ['RS256', 'ES256'],
  });
  return narrowAppleClaims(payload);
}

function narrowAppleClaims(payload: JWTPayload): AppleIdentity {
  if (typeof payload.sub !== 'string' || payload.sub.length === 0) {
    throw new Error('Apple ID token missing sub claim');
  }
  const email = typeof payload.email === 'string' ? payload.email : null;
  // Apple sends email_verified as string 'true' / 'false' historically, or
  // boolean in newer flows. Accept both.
  const raw = (payload as Record<string, unknown>).email_verified;
  const emailVerified = raw === true || raw === 'true';
  return { sub: payload.sub, email, emailVerified };
}

/** Test-only — reset the cached JWKS resolver. */
export function _resetSharedKeySet(): void {
  sharedKeySet = null;
}

/** Test-only — exported for the unit test that exercises narrowing without verify. */
export const _narrowAppleClaims = narrowAppleClaims;

