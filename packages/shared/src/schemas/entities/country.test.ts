import { describe, it, expect } from 'vitest';
import {
  CountrySchema,
  NewCountrySchema,
  CountryFactSchema,
  CultureInfoSchema,
  CurrencySchema,
} from './country';

const validFull = {
  id: '11111111-2222-3333-4444-555555555555',
  code: 'JP',
  code3: 'JPN',
  name: 'Japan',
  officialName: 'Japan',
  tagline: 'Land of the rising sun',
  continent: 'Asia' as const,
  region: 'Eastern Asia',
  capital: 'Tokyo',
  population: 125_000_000,
  areaKm2: 377_975.5,
  flagUrl: 'https://cdn.example/jp.png',
  heroImageUrl: 'https://cdn.example/jp-hero.jpg',
  mapImageUrl: 'https://cdn.example/jp-map.svg',
  facts: [
    { id: 'f1', title: 'Volcanoes', content: 'Many.', category: 'geography' as const },
  ],
  culture: {
    cuisine: ['sushi'],
    traditions: ['tea ceremony'],
    music: ['gagaku'],
    landmarks: [{ name: 'Fuji', description: 'peak', imageUrl: 'https://x' }],
  },
  gallery: [{ url: 'https://x', caption: 'Kyoto', credit: 'unsplash' }],
  whyVisit: ['Cherry blossoms'],
  etiquetteTip: 'Remove shoes',
  languages: ['Japanese'],
  currencies: [{ code: 'JPY', name: 'Yen', symbol: '¥' }],
  timezones: ['Asia/Tokyo'],
  difficultyLevel: 2,
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe('CountrySchema', () => {
  it('parses a valid full row', () => {
    expect(() => CountrySchema.parse(validFull)).not.toThrow();
  });

  it('rejects lowercase code', () => {
    expect(() => CountrySchema.parse({ ...validFull, code: 'jp' })).toThrow();
  });

  it('rejects code with digits', () => {
    // DB CHECK allows digits (only enforces upper + length=2); Zod is stricter.
    expect(() => CountrySchema.parse({ ...validFull, code: 'J1' })).toThrow();
  });

  it('rejects wrong-length code3', () => {
    expect(() => CountrySchema.parse({ ...validFull, code3: 'JP' })).toThrow();
  });

  it('rejects unknown continent', () => {
    expect(() =>
      CountrySchema.parse({ ...validFull, continent: 'Atlantis' as never }),
    ).toThrow();
  });

  it('rejects difficultyLevel out of 1..3', () => {
    expect(() => CountrySchema.parse({ ...validFull, difficultyLevel: 0 })).toThrow();
    expect(() => CountrySchema.parse({ ...validFull, difficultyLevel: 4 })).toThrow();
  });

  it('round-trip parse is stable', () => {
    const once = CountrySchema.parse(validFull);
    const twice = CountrySchema.parse(once);
    expect(twice).toEqual(once);
  });
});

describe('NewCountrySchema', () => {
  it('accepts minimal insert (omits defaults)', () => {
    expect(() =>
      NewCountrySchema.parse({
        code: 'NG',
        code3: 'NGA',
        name: 'Nigeria',
        continent: 'Africa',
      }),
    ).not.toThrow();
  });

  it('still requires the regex on code/code3', () => {
    expect(() =>
      NewCountrySchema.parse({
        code: 'nigeria',
        code3: 'NGA',
        name: 'Nigeria',
        continent: 'Africa',
      }),
    ).toThrow();
  });
});

describe('CountryFactSchema', () => {
  it('parses a valid fact', () => {
    expect(() =>
      CountryFactSchema.parse({
        id: 'f1',
        title: 't',
        content: 'c',
        category: 'history',
      }),
    ).not.toThrow();
  });

  it('rejects unknown category', () => {
    expect(() =>
      CountryFactSchema.parse({
        id: 'f1',
        title: 't',
        content: 'c',
        category: 'made-up',
      }),
    ).toThrow();
  });

  it('imageUrl is optional — parses without it (no key in output)', () => {
    const parsed = CountryFactSchema.parse({
      id: 'f1',
      title: 't',
      content: 'c',
      category: 'history',
    });
    expect(parsed.imageUrl).toBeUndefined();
  });

  it('accepts and preserves an optional imageUrl', () => {
    const parsed = CountryFactSchema.parse({
      id: 'f1',
      title: 't',
      content: 'c',
      category: 'history',
      imageUrl: 'https://cdn.wandolo.com/countries/ng/fact-benin-bronzes.jpg',
    });
    expect(parsed.imageUrl).toBe('https://cdn.wandolo.com/countries/ng/fact-benin-bronzes.jpg');
  });
});

describe('CultureInfoSchema', () => {
  it('parses with nested landmarks', () => {
    expect(() =>
      CultureInfoSchema.parse({
        cuisine: [],
        traditions: [],
        music: [],
        landmarks: [{ name: 'a', description: 'b', imageUrl: 'c' }],
      }),
    ).not.toThrow();
  });
});

describe('CurrencySchema', () => {
  it('parses a valid currency', () => {
    expect(() =>
      CurrencySchema.parse({ code: 'JPY', name: 'Yen', symbol: '¥' }),
    ).not.toThrow();
  });
});
