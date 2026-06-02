import { describe, expect, it, vi } from 'vitest';
import type { CountryContent } from '@wandolo/shared';
import {
  fetchEntry,
  mergeCredits,
  parseUnsplashImage,
  parseWikimediaImage,
  planCountryImages,
  planPathImages,
  unsplashImageSearchUrl,
  wikimediaSearchUrl,
  type BinaryFetchDeps,
  type Credit,
  type FetchEntry,
} from './fetchBinaries.js';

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
    flagUrl: 'https://flagcdn.com/ng.svg',
    heroImageUrl: 'countries/ng/hero.jpg',
    mapImageUrl: 'countries/ng/map.png',
    difficultyLevel: 1,
    languages: ['English'],
    currencies: [{ code: 'NGN', name: 'Nigerian naira', symbol: '₦' }],
    timezones: ['UTC+01:00'],
    facts: [
      { id: 'f1', title: 'Art that predates Europe', content: 'c', category: 'history', imageUrl: 'countries/ng/fact-benin-bronzes.jpg' },
      { id: 'f2', title: 'No image fact', content: 'c', category: 'culture' },
    ],
    culture: {
      cuisine: ['a', 'b'],
      traditions: ['a', 'b'],
      music: ['a', 'b'],
      landmarks: [
        { name: 'Zuma Rock', description: 'd', imageUrl: 'countries/ng/landmark-zuma.jpg' },
        { name: 'Olumo Rock', description: 'd', imageUrl: 'countries/ng/landmark-olumo.jpg' },
      ],
    },
    gallery: Array.from({ length: 9 }, (_, i) => ({
      url: `countries/ng/gallery-${i + 1}.jpg`,
      caption: i === 0 ? 'Lagos skyline at dusk' : '',
      credit: 'x',
    })),
    whyVisit: ['a', 'b'],
    etiquetteTip: 'tip',
    ...overrides,
  };
}

describe('planCountryImages', () => {
  it('plans hero + gallery on Unsplash, landmarks + image-facts on Wikimedia, skips map + the external flag + image-less facts', () => {
    const plan = planCountryImages(country());
    const byKey = new Map(plan.map((e) => [e.key, e]));

    // hero + 9 gallery → unsplash; 2 landmarks + 1 fact-with-image → wikimedia = 13
    expect(plan).toHaveLength(13);
    expect(byKey.get('countries/ng/hero.jpg')).toEqual({
      key: 'countries/ng/hero.jpg',
      query: 'Nigeria landscape',
      source: 'unsplash',
    });
    // gallery uses the caption when present, falls back to a country query
    expect(byKey.get('countries/ng/gallery-1.jpg')?.query).toBe('Lagos skyline at dusk');
    expect(byKey.get('countries/ng/gallery-2.jpg')?.query).toBe('Nigeria scenery');
    // landmark/fact queries name the exact subject + country for an accurate match
    expect(byKey.get('countries/ng/landmark-zuma.jpg')).toEqual({
      key: 'countries/ng/landmark-zuma.jpg',
      query: 'Zuma Rock, Nigeria',
      source: 'wikimedia',
    });
    // fact query comes from the key slug (the real subject), not the editorial title
    expect(byKey.get('countries/ng/fact-benin-bronzes.jpg')).toEqual({
      key: 'countries/ng/fact-benin-bronzes.jpg',
      query: 'benin bronzes, Nigeria',
      source: 'wikimedia',
    });
    // never planned: the static map, the external flag, the image-less fact
    expect(byKey.has('countries/ng/map.png')).toBe(false);
    expect(plan.some((e) => e.key.startsWith('http'))).toBe(false);
  });

  it('skips a hero that is already an external URL', () => {
    const plan = planCountryImages(country({ heroImageUrl: 'https://cdn.example.com/h.jpg' }));
    expect(plan.some((e) => e.key === 'https://cdn.example.com/h.jpg')).toBe(false);
  });
});

describe('planPathImages', () => {
  it('plans the cover on Unsplash when it is a key', () => {
    expect(planPathImages({ coverImageUrl: 'paths/world-tour/cover.jpg' })).toEqual([
      { key: 'paths/world-tour/cover.jpg', query: 'world travel map collage', source: 'unsplash' },
    ]);
  });
  it('plans nothing for an absent or external cover', () => {
    expect(planPathImages({})).toEqual([]);
    expect(planPathImages({ coverImageUrl: 'https://x/y.jpg' })).toEqual([]);
  });
});

describe('search URLs', () => {
  it('wikimedia: file namespace, single hit, bitmap-only, encoded query, image+metadata', () => {
    const url = wikimediaSearchUrl('Zuma Rock, Nigeria');
    expect(url).toContain('commons.wikimedia.org');
    expect(url).toContain('gsrnamespace=6');
    expect(url).toContain('gsrlimit=1');
    // query carries the bitmap filter so PDFs/DjVu scans never match
    expect(url).toContain('gsrsearch=Zuma%20Rock%2C%20Nigeria%20filetype%3Abitmap');
    expect(url).toContain('iiprop=url%7Cextmetadata%7Cmediatype');
  });
  it('unsplash: landscape, single hit, encoded query', () => {
    const url = unsplashImageSearchUrl('Nigeria landscape');
    expect(url).toContain('api.unsplash.com/search/photos');
    expect(url).toContain('query=Nigeria%20landscape');
    expect(url).toContain('per_page=1');
    expect(url).toContain('orientation=landscape');
  });
});

describe('parseWikimediaImage', () => {
  const sample = {
    query: {
      pages: {
        '123': {
          title: 'File:Zuma Rock.jpg',
          imageinfo: [
            {
              url: 'https://upload.wikimedia.org/full/Zuma.jpg',
              thumburl: 'https://upload.wikimedia.org/thumb/Zuma.jpg',
              descriptionurl: 'https://commons.wikimedia.org/wiki/File:Zuma_Rock.jpg',
              extmetadata: {
                LicenseShortName: { value: 'CC BY-SA 4.0' },
                Artist: { value: '<a href="x">Jane&nbsp;Doe</a>' },
              },
            },
          ],
        },
      },
    },
  };

  it('prefers the scaled thumb, strips HTML from the artist, keeps license + source page', () => {
    const hit = parseWikimediaImage(sample);
    expect(hit).toEqual({
      url: 'https://upload.wikimedia.org/thumb/Zuma.jpg',
      sourceUrl: 'https://commons.wikimedia.org/wiki/File:Zuma_Rock.jpg',
      author: 'Jane Doe',
      license: 'CC BY-SA 4.0',
    });
  });

  it('separates adjacent HTML elements in the artist instead of fusing them', () => {
    const hit = parseWikimediaImage({
      query: {
        pages: {
          '1': {
            imageinfo: [
              {
                url: 'https://upload/x.jpg',
                extmetadata: { Artist: { value: '<span>Ada</span><span>Lovelace</span>' } },
              },
            ],
          },
        },
      },
    });
    expect(hit?.author).toBe('Ada Lovelace');
  });

  it('falls back to the full url and default attribution when metadata is thin', () => {
    const hit = parseWikimediaImage({
      query: { pages: { '1': { imageinfo: [{ url: 'https://upload/x.jpg' }] } } },
    });
    expect(hit?.url).toBe('https://upload/x.jpg');
    expect(hit?.author).toBe('Wikimedia Commons');
    expect(hit?.license).toBe('See source');
  });

  it('rejects a non-bitmap result (e.g. a PDF scan that slipped through)', () => {
    const pdf = parseWikimediaImage({
      query: {
        pages: {
          '1': {
            imageinfo: [
              { url: 'https://upload/book.pdf.jpg', mediatype: 'OFFICE', extmetadata: {} },
            ],
          },
        },
      },
    });
    expect(pdf).toBeNull();
  });

  it('returns null for an empty / shapeless response', () => {
    expect(parseWikimediaImage(null)).toBeNull();
    expect(parseWikimediaImage({})).toBeNull();
    expect(parseWikimediaImage({ query: { pages: { '1': {} } } })).toBeNull();
  });
});

describe('parseUnsplashImage', () => {
  it('maps the first result to a hit with attribution + download trigger', () => {
    const hit = parseUnsplashImage({
      results: [
        {
          urls: { regular: 'https://images.unsplash.com/photo-1' },
          user: { name: 'Ada Lovelace' },
          links: { html: 'https://unsplash.com/photos/abc', download_location: 'https://api/dl/abc' },
        },
      ],
    });
    expect(hit).toEqual({
      url: 'https://images.unsplash.com/photo-1',
      sourceUrl: 'https://unsplash.com/photos/abc',
      author: 'Ada Lovelace',
      license: 'Unsplash License',
      downloadLocation: 'https://api/dl/abc',
    });
  });
  it('returns null when there are no results', () => {
    expect(parseUnsplashImage({ results: [] })).toBeNull();
    expect(parseUnsplashImage(null)).toBeNull();
  });
});

describe('mergeCredits', () => {
  it('adds new keys and overwrites existing ones', () => {
    const a: Credit = { key: 'k1', source: 'wikimedia', query: 'q', sourceUrl: 's', author: 'A', license: 'L' };
    const b: Credit = { key: 'k1', source: 'unsplash', query: 'q2', sourceUrl: 's2', author: 'B', license: 'L2' };
    const c: Credit = { key: 'k2', source: 'wikimedia', query: 'q', sourceUrl: 's', author: 'C', license: 'L' };
    const merged = mergeCredits({ k1: a }, [b, c]);
    expect(merged.k1).toEqual(b); // overwritten
    expect(merged.k2).toEqual(c); // added
    expect(Object.keys(merged)).toHaveLength(2);
  });
});

describe('fetchEntry', () => {
  function deps(over: Partial<BinaryFetchDeps> = {}): BinaryFetchDeps {
    return {
      searchJson: vi.fn(async () => ({})),
      download: vi.fn(async () => new Uint8Array([1, 2, 3])),
      exists: vi.fn(async () => false),
      write: vi.fn(async () => {}),
      ...over,
    };
  }
  const wikiEntry: FetchEntry = { key: 'countries/ng/landmark-zuma.jpg', query: 'Zuma Rock', source: 'wikimedia' };
  const stockEntry: FetchEntry = { key: 'countries/ng/hero.jpg', query: 'Nigeria', source: 'unsplash' };

  it('skips a key that is already staged (no search, no download)', async () => {
    const d = deps({ exists: vi.fn(async () => true) });
    const res = await fetchEntry(wikiEntry, d);
    expect(res.status).toBe('skipped');
    expect(d.searchJson).not.toHaveBeenCalled();
    expect(d.download).not.toHaveBeenCalled();
  });

  it('fetches a Wikimedia hit: downloads, writes, returns a credit', async () => {
    const d = deps({
      searchJson: vi.fn(async () => ({
        query: { pages: { '1': { imageinfo: [{ url: 'https://upload/x.jpg', descriptionurl: 'https://page', extmetadata: { LicenseShortName: { value: 'CC0' }, Artist: { value: 'Bob' } } }] } } },
      })),
    });
    const res = await fetchEntry(wikiEntry, d);
    expect(res.status).toBe('fetched');
    expect(d.write).toHaveBeenCalledWith(wikiEntry.key, expect.any(Uint8Array));
    expect(res.credit).toMatchObject({ source: 'wikimedia', license: 'CC0', author: 'Bob', sourceUrl: 'https://page' });
  });

  it('reports no-key for an Unsplash entry when no key is configured (and never searches)', async () => {
    const d = deps();
    const res = await fetchEntry(stockEntry, d);
    expect(res.status).toBe('no-key');
    expect(d.searchJson).not.toHaveBeenCalled();
  });

  it('fetches an Unsplash hit with a key, then pings the download_location', async () => {
    const trigger = vi.fn(async () => {});
    const d = deps({
      unsplashKey: 'KEY',
      triggerDownload: trigger,
      searchJson: vi.fn(async () => ({
        results: [{ urls: { regular: 'https://img/u.jpg' }, user: { name: 'Ada' }, links: { html: 'https://p', download_location: 'https://dl' } }],
      })),
    });
    const res = await fetchEntry(stockEntry, d);
    expect(res.status).toBe('fetched');
    expect(d.searchJson).toHaveBeenCalledWith(expect.stringContaining('api.unsplash.com'), { Authorization: 'Client-ID KEY' });
    expect(trigger).toHaveBeenCalledWith('https://dl', { Authorization: 'Client-ID KEY' });
    expect(res.credit?.author).toBe('Ada');
  });

  it('reports no-result when the source returns nothing', async () => {
    const d = deps({ searchJson: vi.fn(async () => ({ query: { pages: {} } })) });
    const res = await fetchEntry(wikiEntry, d);
    expect(res.status).toBe('no-result');
    expect(d.download).not.toHaveBeenCalled();
  });

  it('reports empty when the download yields zero bytes (nothing written)', async () => {
    const d = deps({
      download: vi.fn(async () => new Uint8Array()),
      searchJson: vi.fn(async () => ({ query: { pages: { '1': { imageinfo: [{ url: 'https://upload/x.jpg' }] } } } })),
    });
    const res = await fetchEntry(wikiEntry, d);
    expect(res.status).toBe('empty');
    expect(d.write).not.toHaveBeenCalled();
  });
});
