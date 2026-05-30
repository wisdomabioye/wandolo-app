import { describe, expect, it } from 'vitest';
import { GLOBAL_LIMITS, RATE_LIMITS, limitFor, tierFor } from './rateLimits.js';

describe('tierFor', () => {
  it('no provider → anon', () => {
    expect(tierFor(undefined)).toBe('anon');
  });
  it('anonymous provider → anon', () => {
    expect(tierFor('anonymous')).toBe('anon');
  });
  it('google/apple → authed', () => {
    expect(tierFor('google')).toBe('authed');
    expect(tierFor('apple')).toBe('authed');
  });
});

describe('limitFor', () => {
  it('returns the URL-only per-route limit when listed (method irrelevant)', () => {
    const listed = RATE_LIMITS.get('/countries')!;
    expect(limitFor('GET', '/countries', 'anon').max).toBe(listed.anon);
    expect(limitFor('GET', '/countries', 'authed').max).toBe(listed.authed);
    expect(limitFor('POST', '/countries', 'anon').max).toBe(listed.anon);
    expect(limitFor('GET', '/countries', 'anon').windowMs).toBe(listed.windowMs);
  });

  it('falls back to GLOBAL_LIMITS for unlisted routes', () => {
    expect(limitFor('GET', '/never-listed', 'anon').max).toBe(GLOBAL_LIMITS.anon);
    expect(limitFor('GET', '/never-listed', 'authed').max).toBe(GLOBAL_LIMITS.authed);
    expect(limitFor('GET', '/never-listed', 'authed').windowMs).toBe(GLOBAL_LIMITS.windowMs);
  });

  // ── Method-aware resolution (PATCH /users/me vs DELETE /users/me) ────
  it('PATCH /users/me allows anon edits (5/min) — display name fix', () => {
    expect(limitFor('PATCH', '/users/me', 'anon').max).toBe(5);
    expect(limitFor('PATCH', '/users/me', 'authed').max).toBe(30);
  });

  it('DELETE /users/me still blocks anon (0/min) — sensitive action', () => {
    expect(limitFor('DELETE', '/users/me', 'anon').max).toBe(0);
    expect(limitFor('DELETE', '/users/me', 'authed').max).toBe(30);
  });

  // ── Anon-required reads/writes (auth `authenticate` accepts anon JWTs) ──
  it('/progress/explore allows anon users to mark countries explored', () => {
    // Anon === authed budget — anon UX depends on accumulating XP / streak.
    expect(limitFor('POST', '/progress/explore', 'anon').max).toBe(30);
    expect(limitFor('POST', '/progress/explore', 'authed').max).toBe(30);
  });

  it('/auth/me allows anon JWTs to refresh on cold start / foreground', () => {
    // Without this, every anon foreground refresh + bootstrap 429s.
    expect(limitFor('GET', '/auth/me', 'anon').max).toBe(60);
    expect(limitFor('GET', '/auth/me', 'authed').max).toBe(60);
  });

  // Regression: `anon: 0` is reserved for routes that should NEVER serve
  // anon users by business rule (DELETE /users/me). Adding a 0 elsewhere
  // would silently break the anonymous-first UX — flag any other case.
  it('no anon: 0 outside of DELETE /users/me (business-rule denials only)', () => {
    const offenders: string[] = [];
    for (const [key, limits] of RATE_LIMITS) {
      if (limits.anon === 0 && key !== 'DELETE /users/me') offenders.push(key);
    }
    expect(offenders).toEqual([]);
  });

  it('method-key takes priority over URL-only fallback (resolution order)', () => {
    // PATCH /users/me is method-keyed; an unrelated method on the same URL
    // would fall through to GLOBAL_LIMITS since no URL-only entry exists.
    expect(limitFor('PATCH', '/users/me', 'anon').max).toBe(5);
    expect(limitFor('PUT', '/users/me', 'anon').max).toBe(GLOBAL_LIMITS.anon);
  });

  it('method name is normalized — lowercase resolves to the same entry', () => {
    expect(limitFor('patch', '/users/me', 'anon').max).toBe(5);
    expect(limitFor('PaTcH', '/users/me', 'anon').max).toBe(5);
  });

  it('every RATE_LIMITS entry has anon <= authed (authed is the cheaper tier)', () => {
    for (const [route, limits] of RATE_LIMITS) {
      expect(limits.anon, `${route}: anon should be <= authed`).toBeLessThanOrEqual(
        limits.authed,
      );
    }
  });

  it('every RATE_LIMITS entry has positive windowMs', () => {
    for (const [route, limits] of RATE_LIMITS) {
      expect(limits.windowMs, `${route}: windowMs > 0`).toBeGreaterThan(0);
    }
  });

  it('method-keyed entries follow the "METHOD URL" shape (no malformed keys)', () => {
    const VALID_METHODS = new Set(['GET', 'POST', 'PATCH', 'PUT', 'DELETE']);
    for (const key of RATE_LIMITS.keys()) {
      if (!key.includes(' ')) continue; // URL-only entry — no method to validate
      const [method, url] = key.split(' ', 2);
      expect(VALID_METHODS.has(method!), `${key}: method "${method}" not recognized`).toBe(true);
      expect(url!.startsWith('/'), `${key}: URL portion must start with "/"`).toBe(true);
    }
  });
});
