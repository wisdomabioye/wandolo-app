import { describe, expect, it } from 'vitest';
import type { CountryContent } from '@wandolo/shared';
import {
  applyGalleryCredits,
  collectImageKeys,
  collectPathImageKeys,
  contentTypeForKey,
  formatImageCredit,
  isExternalUrl,
  resolveCountryImageUrls,
  resolveImageUrl,
  resolvePathImageUrls,
} from './refs.js';

describe('formatImageCredit', () => {
  it('formats Unsplash + Wikimedia per their attribution requirements', () => {
    expect(formatImageCredit({ source: 'unsplash', author: 'Ada Lovelace' })).toBe(
      'Photo by Ada Lovelace on Unsplash',
    );
    expect(
      formatImageCredit({ source: 'wikimedia', author: 'Jeff Attaway', license: 'CC BY 2.0' }),
    ).toBe('Jeff Attaway / Wikimedia Commons (CC BY 2.0)');
  });
});

describe('applyGalleryCredits', () => {
  const credits = {
    'countries/ng/gallery-1.jpg': { source: 'unsplash', author: 'Namnso Ukpanah' },
  };
  it('replaces the gallery credit (matched by url=key) with the real attribution', () => {
    const row = {
      gallery: [
        { url: 'countries/ng/gallery-1.jpg', caption: 'Lagos', credit: 'Placeholder — replace' },
        { url: 'countries/ng/gallery-2.jpg', caption: 'Abuja', credit: 'Placeholder — replace' },
      ],
    };
    const out = applyGalleryCredits(row, credits) as typeof row;
    expect(out.gallery[0]!.credit).toBe('Photo by Namnso Ukpanah on Unsplash');
    // gallery-2 has no fetched credit → keeps its authored value
    expect(out.gallery[1]!.credit).toBe('Placeholder — replace');
  });
  it('returns non-object input unchanged and tolerates a missing gallery', () => {
    expect(applyGalleryCredits(null, credits)).toBeNull();
    expect(applyGalleryCredits({ name: 'X' }, credits)).toEqual({ name: 'X' });
  });
});

const BASE = 'https://cdn.wandolo.com';

function country(overrides: Partial<CountryContent> = {}): CountryContent {
  return {
    code: 'NG',
    code3: 'NGA',
    name: 'Nigeria',
    officialName: 'Federal Republic of Nigeria',
    tagline: 'T',
    continent: 'Africa',
    region: 'Western Africa',
    capital: 'Abuja',
    population: 1,
    areaKm2: 1,
    flagUrl: 'https://flagcdn.com/ng.svg', // external — a full URL, not a key
    heroImageUrl: 'countries/ng/hero.jpg',
    mapImageUrl: 'countries/ng/map.png',
    difficultyLevel: 1,
    languages: ['English'],
    currencies: [{ code: 'NGN', name: 'Nigerian naira', symbol: '₦' }],
    timezones: ['UTC+01:00'],
    facts: [
      { id: 'f1', title: 't', content: 'c', category: 'history', imageUrl: 'countries/ng/fact-1.jpg' },
      { id: 'f2', title: 't', content: 'c', category: 'culture' },
    ],
    culture: {
      cuisine: ['a', 'b'],
      traditions: ['a', 'b'],
      music: ['a', 'b'],
      landmarks: [
        { name: 'L1', description: 'd', imageUrl: 'countries/ng/landmark-1.jpg' },
        { name: 'L2', description: 'd', imageUrl: 'countries/ng/landmark-2.jpg' },
      ],
    },
    gallery: Array.from({ length: 9 }, (_, i) => ({
      url: `countries/ng/gallery-${i + 1}.jpg`,
      caption: 'c',
      credit: 'x',
    })),
    whyVisit: ['a', 'b'],
    etiquetteTip: 'tip',
    ...overrides,
  };
}

describe('contentTypeForKey', () => {
  it('maps extensions to MIME types', () => {
    expect(contentTypeForKey('x/hero.jpg')).toBe('image/jpeg');
    expect(contentTypeForKey('x/hero.jpeg')).toBe('image/jpeg');
    expect(contentTypeForKey('x/map.png')).toBe('image/png');
    expect(contentTypeForKey('x/flag.svg')).toBe('image/svg+xml');
    expect(contentTypeForKey('x/pic.webp')).toBe('image/webp');
  });
  it('falls back to octet-stream for unknown / missing extension', () => {
    expect(contentTypeForKey('x/file.bin')).toBe('application/octet-stream');
    expect(contentTypeForKey('noext')).toBe('application/octet-stream');
  });
});

describe('isExternalUrl', () => {
  it('is true for http(s) URLs, false for keys', () => {
    expect(isExternalUrl('https://flagcdn.com/ng.svg')).toBe(true);
    expect(isExternalUrl('http://x/y.jpg')).toBe(true);
    expect(isExternalUrl('countries/ng/hero.jpg')).toBe(false);
  });
});

describe('resolveImageUrl', () => {
  it('prepends the base to a key', () => {
    expect(resolveImageUrl('countries/ng/hero.jpg', BASE)).toBe(`${BASE}/countries/ng/hero.jpg`);
  });
  it('passes external URLs through unchanged (the flag)', () => {
    expect(resolveImageUrl('https://flagcdn.com/ng.svg', BASE)).toBe('https://flagcdn.com/ng.svg');
  });
  it('normalises a trailing slash on the base and a leading slash on the key', () => {
    expect(resolveImageUrl('/countries/ng/hero.jpg', `${BASE}/`)).toBe(`${BASE}/countries/ng/hero.jpg`);
  });
  it('leaves a key relative when no base is configured', () => {
    expect(resolveImageUrl('countries/ng/hero.jpg', '')).toBe('countries/ng/hero.jpg');
  });
  it('passes an empty value through rather than synthesising a bare `${base}/`', () => {
    expect(resolveImageUrl('', BASE)).toBe('');
  });
  it('appends a cache-busting `?v=` to a resolved key when a version is given', () => {
    expect(resolveImageUrl('countries/ng/hero.jpg', BASE, 'abc123')).toBe(
      `${BASE}/countries/ng/hero.jpg?v=abc123`,
    );
  });
  it('does NOT version the external flag or an unresolved (no-base) key', () => {
    expect(resolveImageUrl('https://flagcdn.com/ng.svg', BASE, 'abc123')).toBe(
      'https://flagcdn.com/ng.svg',
    );
    expect(resolveImageUrl('countries/ng/hero.jpg', '', 'abc123')).toBe('countries/ng/hero.jpg');
  });
});

describe('collectImageKeys', () => {
  it('returns every R2 key (hero, map, gallery, landmarks, facts-with-image), excludes the external flag', () => {
    const keys = collectImageKeys(country());
    expect(keys).toContain('countries/ng/hero.jpg');
    expect(keys).toContain('countries/ng/map.png');
    expect(keys).toContain('countries/ng/gallery-9.jpg');
    expect(keys).toContain('countries/ng/landmark-1.jpg');
    expect(keys).toContain('countries/ng/fact-1.jpg');
    expect(keys).not.toContain('https://flagcdn.com/ng.svg'); // external flag excluded
    // hero + map + 9 gallery + 2 landmarks + 1 fact-with-image = 14
    expect(keys).toHaveLength(14);
  });
  it('de-duplicates repeated keys', () => {
    const dup = country({ mapImageUrl: 'countries/ng/hero.jpg' }); // same key as hero
    const keys = collectImageKeys(dup);
    expect(keys.filter((k) => k === 'countries/ng/hero.jpg')).toHaveLength(1);
  });
});

describe('resolveCountryImageUrls', () => {
  it('resolves every key to a full URL and leaves the external flag untouched', () => {
    const resolved = resolveCountryImageUrls(country(), BASE) as CountryContent;
    expect(resolved.heroImageUrl).toBe(`${BASE}/countries/ng/hero.jpg`);
    expect(resolved.mapImageUrl).toBe(`${BASE}/countries/ng/map.png`);
    expect(resolved.flagUrl).toBe('https://flagcdn.com/ng.svg');
    expect(resolved.gallery[0]!.url).toBe(`${BASE}/countries/ng/gallery-1.jpg`);
    expect(resolved.culture.landmarks[0]!.imageUrl).toBe(`${BASE}/countries/ng/landmark-1.jpg`);
    expect(resolved.facts[0]!.imageUrl).toBe(`${BASE}/countries/ng/fact-1.jpg`);
    // fact without an image stays without one
    expect(resolved.facts[1]!.imageUrl).toBeUndefined();
  });
  it('is a no-op for full-URL inputs (idempotent re-resolve)', () => {
    const once = resolveCountryImageUrls(country(), BASE);
    const twice = resolveCountryImageUrls(once, BASE) as CountryContent;
    expect(twice.heroImageUrl).toBe(`${BASE}/countries/ng/hero.jpg`);
  });
  it('leaves keys relative when the base is empty', () => {
    const resolved = resolveCountryImageUrls(country(), '') as CountryContent;
    expect(resolved.heroImageUrl).toBe('countries/ng/hero.jpg');
  });
  it('returns non-object input unchanged', () => {
    expect(resolveCountryImageUrls(null, BASE)).toBeNull();
    expect(resolveCountryImageUrls('x', BASE)).toBe('x');
  });
  it('cache-busts only the keys present in the versions map, never the flag', () => {
    const versions = {
      'countries/ng/hero.jpg': 'h1',
      'countries/ng/gallery-1.jpg': 'g1',
    };
    const resolved = resolveCountryImageUrls(country(), BASE, versions) as CountryContent;
    expect(resolved.heroImageUrl).toBe(`${BASE}/countries/ng/hero.jpg?v=h1`);
    expect(resolved.gallery[0]!.url).toBe(`${BASE}/countries/ng/gallery-1.jpg?v=g1`);
    // a key absent from the map stays un-versioned (still cached, no waste)
    expect(resolved.gallery[1]!.url).toBe(`${BASE}/countries/ng/gallery-2.jpg`);
    expect(resolved.flagUrl).toBe('https://flagcdn.com/ng.svg'); // never versioned
  });
});

describe('collectPathImageKeys', () => {
  it('returns the cover key when it is a key (not an external URL)', () => {
    expect(collectPathImageKeys({ coverImageUrl: 'paths/world-tour/cover.jpg' })).toEqual([
      'paths/world-tour/cover.jpg',
    ]);
  });
  it('excludes an external cover URL', () => {
    expect(collectPathImageKeys({ coverImageUrl: 'https://cdn.example.com/cover.jpg' })).toEqual([]);
  });
  it('returns nothing for an absent or empty cover', () => {
    expect(collectPathImageKeys({})).toEqual([]);
    expect(collectPathImageKeys({ coverImageUrl: null })).toEqual([]);
    expect(collectPathImageKeys({ coverImageUrl: '' })).toEqual([]);
  });
});

describe('resolvePathImageUrls', () => {
  it('resolves a key-based cover to a full URL', () => {
    const resolved = resolvePathImageUrls({ coverImageUrl: 'paths/world-tour/cover.jpg' }, BASE) as {
      coverImageUrl: string;
    };
    expect(resolved.coverImageUrl).toBe(`${BASE}/paths/world-tour/cover.jpg`);
  });
  it('leaves an external cover untouched', () => {
    const resolved = resolvePathImageUrls(
      { coverImageUrl: 'https://cdn.example.com/cover.jpg' },
      BASE,
    ) as { coverImageUrl: string };
    expect(resolved.coverImageUrl).toBe('https://cdn.example.com/cover.jpg');
  });
  it('leaves the key relative when the base is empty, and returns non-object input unchanged', () => {
    const resolved = resolvePathImageUrls({ coverImageUrl: 'paths/world-tour/cover.jpg' }, '') as {
      coverImageUrl: string;
    };
    expect(resolved.coverImageUrl).toBe('paths/world-tour/cover.jpg');
    expect(resolvePathImageUrls(null, BASE)).toBeNull();
  });
  it('leaves an empty cover empty rather than building a bare `${base}/`', () => {
    const resolved = resolvePathImageUrls({ coverImageUrl: '' }, BASE) as { coverImageUrl: string };
    expect(resolved.coverImageUrl).toBe('');
  });
});
