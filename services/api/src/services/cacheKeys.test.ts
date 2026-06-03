import { describe, expect, it } from 'vitest';
import {
  CACHE_VERSION,
  countriesListCacheKey,
  countryDetailCacheAliases,
  countryDetailCacheKey,
  dailyCacheKey,
  pathDetailCacheKey,
  pathsListCacheKey,
} from './cacheKeys.js';

describe('cacheKeys', () => {
  it('every builder prepends CACHE_VERSION', () => {
    expect(
      countriesListCacheKey({ continent: ['Asia'], search: 'japan', page: 1, limit: 50 }),
    ).toMatch(new RegExp(`^${CACHE_VERSION}:`));
    expect(countryDetailCacheKey('BR', 'u1')).toMatch(new RegExp(`^${CACHE_VERSION}:`));
    expect(dailyCacheKey('2026-05-24')).toMatch(new RegExp(`^${CACHE_VERSION}:`));
  });

  it('countriesListCacheKey is stable for the same inputs', () => {
    const a = countriesListCacheKey({ continent: ['Africa'], search: undefined, page: 1, limit: 50 });
    const b = countriesListCacheKey({ continent: ['Africa'], search: undefined, page: 1, limit: 50 });
    expect(a).toBe(b);
  });

  it('countriesListCacheKey joins multi-continent filters (already normalized → order-stable)', () => {
    expect(
      countriesListCacheKey({ continent: ['Africa', 'Asia'], search: undefined, page: 1, limit: 50 }),
    ).toBe(`${CACHE_VERSION}:countries:list:Africa,Asia::1:50`);
    // empty array behaves exactly like "no filter"
    expect(
      countriesListCacheKey({ continent: [], search: undefined, page: 1, limit: 50 }),
    ).toBe(`${CACHE_VERSION}:countries:list:::1:50`);
  });

  it('countriesListCacheKey lowercases search', () => {
    expect(
      countriesListCacheKey({ continent: undefined, search: 'BRAZIL', page: 1, limit: 50 }),
    ).toBe(`${CACHE_VERSION}:countries:list::brazil:1:50`);
  });

  it('countriesListCacheKey uses empty-string sentinel for absent filters', () => {
    expect(
      countriesListCacheKey({ continent: undefined, search: undefined, page: 1, limit: 50 }),
    ).toBe(`${CACHE_VERSION}:countries:list:::1:50`);
  });

  it('countriesListCacheKey does NOT collide with the absent-search sentinel', () => {
    // Regression: prior implementation used `'none'` as the absent sentinel,
    // which collided with a user search for the literal "NONE" (case-folded).
    const absent = countriesListCacheKey({
      continent: undefined,
      search: undefined,
      page: 1,
      limit: 50,
    });
    const literalNone = countriesListCacheKey({
      continent: undefined,
      search: 'NONE',
      page: 1,
      limit: 50,
    });
    expect(absent).not.toBe(literalNone);
  });

  it('countryDetailCacheKey lowercases idOrCode and maps null userId to `none`', () => {
    expect(countryDetailCacheKey('BR', null)).toBe(`${CACHE_VERSION}:countries:detail:br:none`);
    expect(countryDetailCacheKey('U1-aBc', 'user-9')).toBe(
      `${CACHE_VERSION}:countries:detail:u1-abc:user-9`,
    );
  });

  it('countryDetailCacheAliases yields all three id forms', () => {
    const out = countryDetailCacheAliases(
      { id: 'uuid-xyz', code: 'BR', code3: 'BRA' },
      'user-1',
    );
    expect(out).toEqual([
      `${CACHE_VERSION}:countries:detail:uuid-xyz:user-1`,
      `${CACHE_VERSION}:countries:detail:br:user-1`,
      `${CACHE_VERSION}:countries:detail:bra:user-1`,
    ]);
  });

  it('countryDetailCacheKey/aliases produce the same string for the same UUID', () => {
    const direct = countryDetailCacheKey('uuid-xyz', 'user-1');
    const [aliasFirst] = countryDetailCacheAliases(
      { id: 'uuid-xyz', code: 'BR', code3: 'BRA' },
      'user-1',
    );
    expect(direct).toBe(aliasFirst);
  });

  it('dailyCacheKey embeds the date as-is', () => {
    expect(dailyCacheKey('2026-05-24')).toBe(`${CACHE_VERSION}:daily:2026-05-24`);
  });

  it('pathsListCacheKey scopes by userId', () => {
    expect(pathsListCacheKey('user-1')).toBe(`${CACHE_VERSION}:paths:list:user-1`);
    expect(pathsListCacheKey('user-2')).not.toBe(pathsListCacheKey('user-1'));
  });

  it('pathDetailCacheKey scopes by id and userId', () => {
    expect(pathDetailCacheKey('explorer-101', 'user-1')).toBe(
      `${CACHE_VERSION}:paths:detail:explorer-101:user-1`,
    );
    expect(pathDetailCacheKey('explorer-101', 'user-2')).not.toBe(
      pathDetailCacheKey('explorer-101', 'user-1'),
    );
  });
});
