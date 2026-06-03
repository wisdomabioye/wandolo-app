import { describe, it, expect } from 'vitest';
import { CountriesListQuerySchema } from './countries';

/** Parse helper — query values arrive string-typed (or string[]) from the wire. */
function parse(input: Record<string, unknown>) {
  return CountriesListQuerySchema.parse(input);
}

describe('CountriesListQuerySchema — continent multi-select (F-12)', () => {
  it('accepts a single continent value → one-element array', () => {
    expect(parse({ continent: 'Africa' }).continent).toEqual(['Africa']);
  });

  it('accepts repeated keys (array) and normalizes to canonical order', () => {
    expect(parse({ continent: ['Asia', 'Africa'] }).continent).toEqual(['Africa', 'Asia']);
  });

  it('dedupes repeated values', () => {
    expect(parse({ continent: ['Africa', 'Africa', 'Asia'] }).continent).toEqual([
      'Africa',
      'Asia',
    ]);
  });

  it('treats absent / empty as NO filter (undefined), never an empty array', () => {
    expect(parse({}).continent).toBeUndefined();
    expect(parse({ continent: '' }).continent).toBeUndefined();
    // a stray empty value inside the array is dropped, not failed
    expect(parse({ continent: ['', 'Africa'] }).continent).toEqual(['Africa']);
    // …and an all-empty array collapses to no filter
    expect(parse({ continent: ['', ''] }).continent).toBeUndefined();
  });

  it('rejects an invalid continent value', () => {
    expect(CountriesListQuerySchema.safeParse({ continent: 'Atlantis' }).success).toBe(false);
    expect(CountriesListQuerySchema.safeParse({ continent: ['Africa', 'Atlantis'] }).success).toBe(
      false,
    );
  });

  it('keeps pagination defaults + search alongside the filter', () => {
    const out = parse({ continent: ['Europe'], search: 'fra' });
    expect(out).toMatchObject({ continent: ['Europe'], search: 'fra', page: 1, limit: 50 });
  });
});
