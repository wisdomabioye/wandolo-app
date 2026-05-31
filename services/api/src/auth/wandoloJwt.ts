// Wandolo-issued JWT (HS256). Per ADR-0002.
//
// The api signs its own tokens after verifying an upstream OAuth ID token
// (Google/Apple) OR creating an anonymous account. Mobile stores the
// returned token in `expo-secure-store` and presents it as `Authorization:
// Bearer <token>` on subsequent requests.
//
// Token shape: `{ id, email | null, authProvider }`. No PII beyond what
// the user already provided via the OAuth flow.

import jwt from 'jsonwebtoken';
import { requireJwtSecret } from '../config/env.js';

/** 30 days — matches the 5star reference pattern. Re-auth required after. */
export const JWT_EXPIRES_IN = '30d';

/** Algorithm — HS256 with a shared server-side secret. */
const JWT_ALGORITHM = 'HS256' as const;

export interface WandoloJwtPayload {
  /** users.id (uuid) — the subject of the token. */
  id: string;
  /** Verified email when authProvider is google/apple; null for anonymous. */
  email: string | null;
  /** 'anonymous' | 'google' | 'apple' — matches the users.authProvider column. */
  authProvider: string;
}

interface DecodedWandoloJwt extends WandoloJwtPayload {
  iat: number;
  exp: number;
}

/** Result of verifyWandoloToken — discriminated by `ok`. */
export type VerifyResult =
  | { ok: true; payload: DecodedWandoloJwt }
  | { ok: false; reason: 'expired' | 'invalid' };

/** Sign a Wandolo JWT. Throws if JWT_SECRET is unset. */
export function signWandoloToken(payload: WandoloJwtPayload): string {
  return jwt.sign(payload, requireJwtSecret(), {
    algorithm: JWT_ALGORITHM,
    expiresIn: JWT_EXPIRES_IN,
  });
}

/**
 * Verify a Wandolo JWT. Returns a discriminated result rather than throwing,
 * so callers can map cleanly to AUTH_EXPIRED vs AUTH_REQUIRED envelope codes.
 */
export function verifyWandoloToken(token: string): VerifyResult {
  try {
    const decoded = jwt.verify(token, requireJwtSecret(), {
      algorithms: [JWT_ALGORITHM],
    });
    if (typeof decoded !== 'object' || decoded === null) {
      return { ok: false, reason: 'invalid' };
    }
    return { ok: true, payload: decoded as DecodedWandoloJwt };
  } catch (err) {
    if (err instanceof jwt.TokenExpiredError) {
      return { ok: false, reason: 'expired' };
    }
    return { ok: false, reason: 'invalid' };
  }
}
