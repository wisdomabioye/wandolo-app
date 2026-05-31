import { describe, expect, it } from 'vitest';
import {
  mapRestCountries,
  mapUnsplashCandidates,
  mapWikipediaExtract,
  mapWorldBankPopulation,
} from './sources.js';

function restEntry(overrides: Record<string, unknown> = {}) {
  return [
    {
      name: { common: 'Nigeria', official: 'Federal Republic of Nigeria' },
      cca2: 'ng',
      cca3: 'nga',
      region: 'Africa',
      subregion: 'Western Africa',
      capital: ['Abuja'],
      population: 206139589,
      area: 923768,
      languages: { eng: 'English' },
      currencies: { NGN: { name: 'Nigerian naira', symbol: '₦' } },
      timezones: ['UTC+01:00'],
      flags: { svg: 'https://flagcdn.com/ng.svg', png: 'https://flagcdn.com/ng.png' },
      ...overrides,
    },
  ];
}

describe('mapRestCountries', () => {
  it('maps a full entry and uppercases codes', () => {
    const c = mapRestCountries(restEntry());
    expect(c).toMatchObject({
      code: 'NG',
      code3: 'NGA',
      name: 'Nigeria',
      officialName: 'Federal Republic of Nigeria',
      continent: 'Africa',
      region: 'Western Africa',
      capital: 'Abuja',
      population: 206139589,
      areaKm2: 923768,
      flagUrl: 'https://flagcdn.com/ng.svg',
      languages: ['English'],
      timezones: ['UTC+01:00'],
    });
    expect(c.currencies).toEqual([{ code: 'NGN', name: 'Nigerian naira', symbol: '₦' }]);
  });

  it('maps the Antarctic region to the Antarctica continent', () => {
    expect(mapRestCountries(restEntry({ region: 'Antarctic' })).continent).toBe('Antarctica');
  });

  it('splits the Americas region by subregion (N/S America)', () => {
    const continentFor = (subregion: string) =>
      mapRestCountries(restEntry({ region: 'Americas', subregion })).continent;
    expect(continentFor('North America')).toBe('North America');
    expect(continentFor('Central America')).toBe('North America'); // CR
    expect(continentFor('Caribbean')).toBe('North America'); // JM
    expect(continentFor('South America')).toBe('South America'); // BR/AR/CL
  });

  it('throws for an Americas country with a missing/unknown subregion', () => {
    expect(() =>
      mapRestCountries(restEntry({ region: 'Americas', subregion: undefined })),
    ).toThrow(/subregion/i);
    expect(() =>
      mapRestCountries(restEntry({ region: 'Americas', subregion: 'Narnia' })),
    ).toThrow(/subregion/i);
  });

  it('throws (does not silently default) when region is missing/unmapped', () => {
    expect(() => mapRestCountries(restEntry({ region: undefined }))).toThrow(/region/i);
    expect(() => mapRestCountries(restEntry({ region: 'Middle-earth' }))).toThrow(/region/i);
  });

  it('tolerates missing optional fields', () => {
    const c = mapRestCountries(
      restEntry({ capital: undefined, currencies: undefined, languages: undefined, flags: undefined }),
    );
    expect(c.capital).toBeNull();
    expect(c.currencies).toEqual([]);
    expect(c.languages).toEqual([]);
    expect(c.flagUrl).toBeNull();
  });

  it('throws on an empty array', () => {
    expect(() => mapRestCountries([])).toThrow();
  });
});

describe('mapWorldBankPopulation', () => {
  it('returns the first non-null value', () => {
    const json = [{ page: 1 }, [{ value: null, date: '2023' }, { value: 206139589, date: '2022' }]];
    expect(mapWorldBankPopulation(json)).toBe(206139589);
  });

  it('returns null on an unexpected shape', () => {
    expect(mapWorldBankPopulation({ nope: true })).toBeNull();
    expect(mapWorldBankPopulation([{ page: 1 }, [{ value: null }]])).toBeNull();
  });
});

describe('mapWikipediaExtract', () => {
  it('returns the extract text', () => {
    expect(mapWikipediaExtract({ extract: 'Nigeria is a country.' })).toBe('Nigeria is a country.');
  });
  it('returns null when absent', () => {
    expect(mapWikipediaExtract({})).toBeNull();
    expect(mapWikipediaExtract('nope')).toBeNull();
  });
});

describe('mapUnsplashCandidates', () => {
  it('extracts regular image URLs', () => {
    const json = { results: [{ urls: { regular: 'u1' } }, { urls: { regular: 'u2' } }] };
    expect(mapUnsplashCandidates(json)).toEqual(['u1', 'u2']);
  });
  it('returns [] on a bad shape', () => {
    expect(mapUnsplashCandidates({})).toEqual([]);
  });
});
