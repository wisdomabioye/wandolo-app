import jwt from 'jsonwebtoken';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { resetEnvCache } from '../config/env.js';
import {
  JWT_EXPIRES_IN,
  signWandoloToken,
  verifyWandoloToken,
} from './wandoloJwt.js';

// Tests use a deterministic JWT_SECRET so signed tokens are reproducible.
const TEST_SECRET = 'test-jwt-secret-must-be-at-least-32-chars';

beforeEach(() => {
  process.env.JWT_SECRET = TEST_SECRET;
  resetEnvCache();
});

afterEach(() => {
  resetEnvCache();
});

describe('signWandoloToken / verifyWandoloToken round-trip', () => {
  it('signs and verifies a valid payload', () => {
    const token = signWandoloToken({
      id: '11111111-2222-3333-4444-555555555555',
      email: 'a@b.com',
      authProvider: 'google',
    });
    const result = verifyWandoloToken(token);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.payload.id).toBe('11111111-2222-3333-4444-555555555555');
      expect(result.payload.email).toBe('a@b.com');
      expect(result.payload.authProvider).toBe('google');
      expect(typeof result.payload.iat).toBe('number');
      expect(typeof result.payload.exp).toBe('number');
    }
  });

  it('accepts null email (anonymous user)', () => {
    const token = signWandoloToken({
      id: '11111111-2222-3333-4444-555555555555',
      email: null,
      authProvider: 'anonymous',
    });
    const result = verifyWandoloToken(token);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.payload.email).toBeNull();
  });

  it('uses the configured 30d expiry', () => {
    expect(JWT_EXPIRES_IN).toBe('30d');
    const token = signWandoloToken({ id: 'x', email: null, authProvider: 'anonymous' });
    const result = verifyWandoloToken(token);
    expect(result.ok).toBe(true);
    if (result.ok) {
      const lifetime = result.payload.exp - result.payload.iat;
      // 30 days = 2,592,000s; allow ±5s for clock drift.
      expect(lifetime).toBeGreaterThanOrEqual(2_592_000 - 5);
      expect(lifetime).toBeLessThanOrEqual(2_592_000 + 5);
    }
  });
});

describe('verifyWandoloToken rejections', () => {
  it('returns { ok: false, reason: "invalid" } for a malformed token', () => {
    const result = verifyWandoloToken('not-a-token');
    expect(result).toEqual({ ok: false, reason: 'invalid' });
  });

  it('returns "invalid" for a token signed with a different secret', () => {
    const foreign = jwt.sign({ id: 'x', email: null, authProvider: 'anonymous' }, 'other-secret-32-chars-long-aaaaaa', {
      algorithm: 'HS256',
      expiresIn: '30d',
    });
    expect(verifyWandoloToken(foreign)).toEqual({ ok: false, reason: 'invalid' });
  });

  it('returns "expired" for an expired token', () => {
    // Sign with -1s expiry (already past) using the same secret.
    const expired = jwt.sign(
      { id: 'x', email: null, authProvider: 'anonymous' },
      TEST_SECRET,
      { algorithm: 'HS256', expiresIn: -1 },
    );
    expect(verifyWandoloToken(expired)).toEqual({ ok: false, reason: 'expired' });
  });

  it('returns "invalid" for a token with the wrong algorithm', () => {
    // None-alg tokens MUST be rejected (security: alg-confusion attack).
    const noneAlg = jwt.sign({ id: 'x', email: null, authProvider: 'anonymous' }, '', {
      algorithm: 'none',
    });
    expect(verifyWandoloToken(noneAlg)).toEqual({ ok: false, reason: 'invalid' });
  });
});
