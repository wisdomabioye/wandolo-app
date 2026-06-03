import { describe, expect, it } from 'vitest';
import { normalizeIsoCodes, visitedCountriesFilter } from './visited-filter';

describe('normalizeIsoCodes', () => {
  it('uppercases + de-dupes', () => {
    expect(normalizeIsoCodes(['ng', 'NG', 'jp']).sort()).toEqual(['JP', 'NG']);
  });
  it('returns empty for empty input', () => {
    expect(normalizeIsoCodes([])).toEqual([]);
  });
});

describe('visitedCountriesFilter', () => {
  it('builds an `in iso_3166_1` filter over the normalized codes', () => {
    expect(visitedCountriesFilter(['ng', 'JP'])).toEqual([
      'in',
      ['get', 'iso_3166_1'],
      ['literal', ['NG', 'JP']],
    ]);
  });
  it('matches nothing for an empty visited set (blank layer, not all countries)', () => {
    expect(visitedCountriesFilter([])).toEqual(['in', ['get', 'iso_3166_1'], ['literal', []]]);
  });
});
