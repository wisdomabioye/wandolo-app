import { describe, it, expect } from 'vitest';
import { CONTINENTS, TOUCHABLE_CONTINENTS } from './continent';

// NOTE: there's source-doc drift between 07-GAMIFICATION.md §4 A10
// (which lists N. America + S. America as separate touchable continents, total 6)
// and 05-FEATURES-V1.md §F3 (which groups them as one "Americas" continent).
// Code follows 05-FEATURES-V1; OI-16 in open_issues.md tracks the reconciliation.
describe('continent enums', () => {
  it('CONTINENTS includes 5 inhabited continents + Antarctica (6 total)', () => {
    expect(CONTINENTS).toHaveLength(6);
    for (const c of ['Africa', 'Asia', 'Europe', 'Americas', 'Oceania', 'Antarctica']) {
      expect(CONTINENTS).toContain(c);
    }
  });

  it('TOUCHABLE_CONTINENTS excludes Antarctica', () => {
    expect(TOUCHABLE_CONTINENTS).toHaveLength(5);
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
