import { describe, it, expect } from 'vitest';
import { CONTINENTS, TOUCHABLE_CONTINENTS, normalizeContinents } from './continent';

// OI-16 RESOLVED 2026-05-31 — North & South America are SEPARATE continents
// (6 touchable + Antarctica = 7 total). A10 `continental` threshold is 6.
describe('continent enums', () => {
  it('CONTINENTS includes 6 inhabited continents + Antarctica (7 total)', () => {
    expect(CONTINENTS).toHaveLength(7);
    for (const c of [
      'Africa',
      'Asia',
      'Europe',
      'North America',
      'South America',
      'Oceania',
      'Antarctica',
    ]) {
      expect(CONTINENTS).toContain(c);
    }
  });

  it('does NOT contain the old merged "Americas" bucket', () => {
    expect(CONTINENTS).not.toContain('Americas');
    expect(TOUCHABLE_CONTINENTS).not.toContain('Americas');
  });

  it('TOUCHABLE_CONTINENTS has the 6 inhabited continents, excludes Antarctica', () => {
    expect(TOUCHABLE_CONTINENTS).toHaveLength(6);
    expect(TOUCHABLE_CONTINENTS).not.toContain('Antarctica');
  });

  it('every TOUCHABLE_CONTINENTS entry is a valid CONTINENTS entry', () => {
    for (const c of TOUCHABLE_CONTINENTS) {
      expect(CONTINENTS).toContain(c);
    }
  });

  it('exposes the arrays as Array.isArray-compatible values at runtime', () => {
    expect(Array.isArray(CONTINENTS)).toBe(true);
    expect(Array.isArray(TOUCHABLE_CONTINENTS)).toBe(true);
  });

  it('CONTINENTS has no duplicates', () => {
    const set = new Set(CONTINENTS);
    expect(set.size).toBe(CONTINENTS.length);
  });
});

describe('normalizeContinents', () => {
  it('dedupes and returns canonical CONTINENTS order regardless of input order', () => {
    expect(normalizeContinents(['Asia', 'Africa', 'Asia'])).toEqual(['Africa', 'Asia']);
    expect(normalizeContinents(['Oceania', 'Europe', 'Africa'])).toEqual([
      'Africa',
      'Europe',
      'Oceania',
    ]);
  });
  it('returns an empty array for empty input (stable key for "no filter")', () => {
    expect(normalizeContinents([])).toEqual([]);
  });
  it('produces an identical result for any permutation of the same set', () => {
    const a = normalizeContinents(['Africa', 'Asia', 'Europe']);
    const b = normalizeContinents(['Europe', 'Africa', 'Asia']);
    expect(a).toEqual(b);
  });
});
