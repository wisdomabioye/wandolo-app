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
  it('returns the per-route limit when listed', () => {
    const listed = RATE_LIMITS.get('/countries')!;
    expect(limitFor('/countries', 'anon').max).toBe(listed.anon);
    expect(limitFor('/countries', 'authed').max).toBe(listed.authed);
    expect(limitFor('/countries', 'anon').windowMs).toBe(listed.windowMs);
  });

  it('falls back to GLOBAL_LIMITS for unlisted routes', () => {
    expect(limitFor('/never-listed', 'anon').max).toBe(GLOBAL_LIMITS.anon);
    expect(limitFor('/never-listed', 'authed').max).toBe(GLOBAL_LIMITS.authed);
    expect(limitFor('/never-listed', 'authed').windowMs).toBe(GLOBAL_LIMITS.windowMs);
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
});
