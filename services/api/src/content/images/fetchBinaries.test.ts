import { describe, expect, it, vi } from 'vitest';
import type { CountryContent } from '@wandolo/shared';
import type { AiClient } from './ai.js';
import {
  captionGalleryQuery,
  captionKeywords,
  captionSubject,
  classifyGrabUrl,
  fetchEntry,
  grabImage,
  mergeAiAttempts,
  mergeCredits,
  parseUnsplashImage,
  parseWikimediaImage,
  pickUnsplashImage,
  pickWikimediaImage,
  planCountryImages,
  planPathImages,
  unsplashCandidates,
  unsplashImageSearchUrl,
  unsplashPhotoApiUrl,
  wikimediaCandidates,
  wikimediaFileInfoUrl,
  wikimediaSearchUrl,
  type BinaryFetchDeps,
  type Credit,
  type FetchEntry,
} from './fetchBinaries.js';

/** Stub AiClient: replies with `vision` JSON for the vision model, `query` JSON
 *  otherwise (caption understanding). */
function aiStub(opts: { query?: string; vision?: string } = {}): AiClient {
  return {
    textModel: 'tm',
    visionModel: 'vm',
    chat: vi.fn(async (_msgs: unknown, model: string) =>
      model === 'vm'
        ? (opts.vision ?? '{"bestIndex":0,"confidence":0.9}')
        : (opts.query ?? '{"query":"Q","altQueries":[]}'),
    ),
  };
}

describe('classifyGrabUrl', () => {
  it('extracts the 11-char id from an Unsplash photo page (slug or bare)', () => {
    expect(classifyGrabUrl('https://unsplash.com/photos/a-lagos-view-AbC123XyZ_0')).toEqual({
      kind: 'unsplash',
      id: 'AbC123XyZ_0',
    });
    expect(classifyGrabUrl('https://unsplash.com/photos/AbC123XyZ_0?x=1')).toEqual({
      kind: 'unsplash',
      id: 'AbC123XyZ_0',
    });
  });
  it('extracts the File: title from a Wikimedia Commons page', () => {
    expect(classifyGrabUrl('https://commons.wikimedia.org/wiki/File:Zuma_Rock.jpg')).toEqual({
      kind: 'wikimedia',
      title: 'File:Zuma_Rock.jpg',
    });
  });
  it('recognises a bare image URL, and rejects anything else', () => {
    expect(classifyGrabUrl('https://example.com/photo.jpg')).toEqual({
      kind: 'direct',
      url: 'https://example.com/photo.jpg',
    });
    expect(classifyGrabUrl('https://example.com/some-article')).toBeNull();
  });
});

describe('grab URL builders', () => {
  it('target the single-item endpoints', () => {
    expect(unsplashPhotoApiUrl('AbC123XyZ_0')).toBe('https://api.unsplash.com/photos/AbC123XyZ_0');
    const w = wikimediaFileInfoUrl('File:Zuma Rock.jpg');
    expect(w).toContain('titles=File%3AZuma%20Rock.jpg');
    expect(w).toContain('prop=imageinfo');
  });
});

describe('grabImage', () => {
  function deps(over: Partial<BinaryFetchDeps> = {}): BinaryFetchDeps {
    return {
      searchJson: vi.fn(async () => ({})),
      download: vi.fn(async () => new Uint8Array([1, 2, 3])),
      exists: vi.fn(async () => false),
      write: vi.fn(async () => {}),
      ...over,
    };
  }
  const KEY = 'countries/ng/gallery-7.jpg';

  it('grabs an Unsplash photo by URL with auto-credit + download ping', async () => {
    const trigger = vi.fn(async () => {});
    const d = deps({
      unsplashKey: 'KEY',
      triggerDownload: trigger,
      // /photos/{id} returns a SINGLE photo object (grabImage wraps it).
      searchJson: vi.fn(async () => ({
        urls: { regular: 'https://img/u.jpg' },
        user: { name: 'Namnso Ukpanah' },
        links: { html: 'https://p', download_location: 'https://dl' },
      })),
    });
    const res = await grabImage(KEY, 'https://unsplash.com/photos/AbC123XyZ_0', d);
    expect(res.status).toBe('fetched');
    expect(res.credit).toMatchObject({ source: 'unsplash', author: 'Namnso Ukpanah', key: KEY });
    expect(d.write).toHaveBeenCalledWith(KEY, expect.any(Uint8Array));
    expect(trigger).toHaveBeenCalled();
  });

  it('grabs a Wikimedia Commons file by URL with author + license', async () => {
    const d = deps({
      searchJson: vi.fn(async () => ({
        query: {
          pages: {
            '1': {
              imageinfo: [
                {
                  url: 'https://upload/x.jpg',
                  descriptionurl: 'https://page',
                  extmetadata: { LicenseShortName: { value: 'CC0' }, Artist: { value: 'Bob' } },
                },
              ],
            },
          },
        },
      })),
    });
    const res = await grabImage(KEY, 'https://commons.wikimedia.org/wiki/File:X.jpg', d);
    expect(res.status).toBe('fetched');
    expect(res.credit).toMatchObject({ source: 'wikimedia', author: 'Bob', license: 'CC0' });
  });

  it('grabs a bare image URL with an empty (direct) credit — no metadata fetch', async () => {
    const d = deps();
    const res = await grabImage(KEY, 'https://example.com/photo.jpg', d);
    expect(res.status).toBe('fetched');
    expect(res.credit).toMatchObject({ source: 'direct', author: '' });
    expect(d.searchJson).not.toHaveBeenCalled();
    expect(d.download).toHaveBeenCalledWith('https://example.com/photo.jpg');
  });

  it('reports no-key for an Unsplash URL with no key, and unsupported for junk', async () => {
    expect((await grabImage(KEY, 'https://unsplash.com/photos/AbC123XyZ_0', deps())).status).toBe(
      'no-key',
    );
    expect(
      (await grabImage(KEY, 'https://example.com/article', deps({ unsplashKey: 'KEY' }))).status,
    ).toBe('unsupported');
  });
});

describe('captionKeywords', () => {
  it('keeps the first N content words, dropping articles/stopwords/punctuation', () => {
    expect(captionKeywords('The Lagos skyline glowing across the lagoon at dusk.', 3)).toBe(
      'Lagos skyline glowing',
    );
    expect(captionKeywords('A plate of smoky, deep-orange party jollof rice.', 2)).toBe(
      'plate smoky',
    );
    expect(captionKeywords('Elephants gathering at a waterhole in Yankari National Park.', 3)).toBe(
      'Elephants gathering waterhole',
    );
  });

  it('produces DISTINCT keywords for distinct captions (so gallery slots differ)', () => {
    expect(captionKeywords('Zuma Rock looming over the road into Abuja.', 2)).toBe('Zuma Rock');
    expect(captionKeywords('Olumo Rock rising above the rooftops of Abeokuta.', 2)).toBe(
      'Olumo Rock',
    );
  });
});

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
  it('leads gallery with Wikimedia (the named subject) then Unsplash; hero with Unsplash then Wikimedia; landmarks/facts Wikimedia-then-Unsplash; skips map + external flag + image-less facts', () => {
    const plan = planCountryImages(country());
    const byKey = new Map(plan.map((e) => [e.key, e]));

    // hero + 9 gallery + 2 landmarks + 1 fact-with-image = 13
    expect(plan).toHaveLength(13);

    // hero: a curated Unsplash landscape first; Commons (flag/map-prone for a
    // bare country name) only as a last resort.
    expect(byKey.get('countries/ng/hero.jpg')?.attempts).toEqual([
      { source: 'unsplash', query: 'Nigeria landscape' },
      { source: 'unsplash', query: 'Nigeria' },
      { source: 'wikimedia', query: 'Nigeria landscape' },
    ]);

    // gallery WITH a caption: Wikimedia on the SUBJECT first, then Unsplash
    // keyword forms (distinct per slot).
    expect(byKey.get('countries/ng/gallery-1.jpg')?.attempts).toEqual([
      { source: 'wikimedia', query: 'Lagos skyline dusk Nigeria' },
      { source: 'unsplash', query: 'Lagos skyline dusk' },
      { source: 'unsplash', query: 'Lagos skyline' },
    ]);

    // gallery WITHOUT a caption: no subject → the Wikimedia attempt is dropped
    // (no searching ""), leaving Unsplash on a country query.
    expect(byKey.get('countries/ng/gallery-2.jpg')?.attempts).toEqual([
      { source: 'unsplash', query: 'Nigeria scenery' },
      { source: 'unsplash', query: 'Nigeria' },
    ]);

    // landmark: Commons (named place) first, Unsplash backup.
    expect(byKey.get('countries/ng/landmark-zuma.jpg')?.attempts).toEqual([
      { source: 'wikimedia', query: 'Zuma Rock, Nigeria' },
      { source: 'unsplash', query: 'Zuma Rock Nigeria' },
    ]);

    // fact: subject from the key slug (not the editorial title), Commons first.
    expect(byKey.get('countries/ng/fact-benin-bronzes.jpg')?.attempts).toEqual([
      { source: 'wikimedia', query: 'benin bronzes, Nigeria' },
      { source: 'unsplash', query: 'benin bronzes Nigeria' },
    ]);

    // never planned: the static map, the external flag, the image-less fact
    expect(byKey.has('countries/ng/map.png')).toBe(false);
    expect(plan.some((e) => e.key.startsWith('http'))).toBe(false);
  });

  it('uses the proper-noun subject for the leading Wikimedia query when the caption names one', () => {
    const c = country();
    c.gallery[0]!.caption = 'Hand-woven Aso Oke cloth in vivid indigo and gold.';
    const plan = planCountryImages(c);
    const g1 = plan.find((e) => e.key === 'countries/ng/gallery-1.jpg');
    expect(g1?.attempts[0]).toEqual({ source: 'wikimedia', query: 'Aso Oke Nigeria' });
  });

  it('skips a hero that is already an external URL', () => {
    const plan = planCountryImages(country({ heroImageUrl: 'https://cdn.example.com/h.jpg' }));
    expect(plan.some((e) => e.key === 'https://cdn.example.com/h.jpg')).toBe(false);
  });

  it('attaches caption + country to each entry (for the AI path)', () => {
    const byKey = new Map(planCountryImages(country()).map((e) => [e.key, e]));
    expect(byKey.get('countries/ng/gallery-1.jpg')).toMatchObject({
      caption: 'Lagos skyline at dusk',
      country: 'Nigeria',
    });
    expect(byKey.get('countries/ng/hero.jpg')?.caption).toBe('Scenic landscape of Nigeria');
    expect(byKey.get('countries/ng/landmark-zuma.jpg')?.caption).toBe('Zuma Rock');
    expect(byKey.get('countries/ng/fact-benin-bronzes.jpg')?.caption).toBe('benin bronzes');
  });
});

describe('planPathImages', () => {
  it('plans the cover on Unsplash (generic travel collage, then broader)', () => {
    expect(planPathImages({ coverImageUrl: 'paths/world-tour/cover.jpg' })).toEqual([
      {
        key: 'paths/world-tour/cover.jpg',
        attempts: [
          { source: 'unsplash', query: 'world travel map collage' },
          { source: 'unsplash', query: 'travel' },
        ],
      },
    ]);
  });
  it('plans nothing for an absent or external cover', () => {
    expect(planPathImages({})).toEqual([]);
    expect(planPathImages({ coverImageUrl: 'https://x/y.jpg' })).toEqual([]);
  });
});

describe('captionSubject', () => {
  it('pulls a mid-sentence proper-noun run, dropping a leading common/compound word', () => {
    expect(captionSubject('Hand-woven Aso Oke cloth in vivid indigo and gold.')).toBe('Aso Oke');
    expect(captionSubject('Horsemen in brilliant regalia at a northern Durbar festival.')).toBe(
      'Durbar',
    );
    expect(captionSubject('Elephants gathering at a waterhole in Yankari National Park.')).toBe(
      'Yankari National Park',
    );
  });
  it('keeps a multi-word name that opens the sentence (next word also a proper noun)', () => {
    expect(captionSubject('Zuma Rock looming over the road into Abuja.')).toBe('Zuma Rock');
    expect(captionSubject('Niger Delta creeks at dawn.')).toBe('Niger Delta');
  });
  it('drops a stopword/article opener and takes the proper noun after it', () => {
    expect(captionSubject('The Lekki Conservation Centre canopy walkway.')).toBe(
      'Lekki Conservation Centre',
    );
  });
  it('falls back to the keyword form when the caption names nothing', () => {
    expect(captionSubject('A plate of smoky, deep-orange party jollof rice.')).toBe(
      'plate smoky deep-orange',
    );
  });
});

describe('captionGalleryQuery', () => {
  it('prefixes the DEPICTED subject so the search targets it, not just the place', () => {
    // the whole point: "lion … Kruger" must search the lion, not return any park animal
    expect(captionGalleryQuery('lion surveying the savannah in Kruger National Park')).toBe(
      'lion Kruger National Park',
    );
    expect(captionGalleryQuery('Elephants gathering at a waterhole in Yankari National Park.')).toBe(
      'Elephants Yankari National Park',
    );
  });
  it('keeps an adjective+noun subject (the noun is not dropped as if "African" were the subject)', () => {
    expect(
      captionGalleryQuery('African penguins gathered on the sand at Boulders Beach'),
    ).toBe('African penguins Boulders Beach');
    expect(
      captionGalleryQuery('Fishing canoes threading the mangrove creeks of the Niger Delta'),
    ).toBe('Fishing canoes Niger Delta');
  });
  it('drops a verb form after the subject noun — a stray verb wrecks the search', () => {
    // live: "lion surveying Kruger" returns a carpenter bee; "lion Kruger" returns lions
    expect(captionGalleryQuery('lion surveying the savannah in Kruger National Park')).not.toContain(
      'surveying',
    );
    expect(captionGalleryQuery('Elephants gathering at a waterhole in Yankari National Park.')).not.toContain(
      'gathering',
    );
  });
  it('does not duplicate a lead word already inside the subject', () => {
    expect(captionGalleryQuery('Zuma Rock looming over the road into Abuja.')).toBe('Zuma Rock');
  });
  it('drops a hyphenated compound adjective opener (keeps the clean subject)', () => {
    expect(captionGalleryQuery('Hand-woven Aso Oke cloth in vivid indigo and gold.')).toBe(
      'Aso Oke',
    );
  });
});

describe('search URLs', () => {
  it('wikimedia: file namespace, several hits (for re-ranking), bitmap-only, encoded query, image+metadata', () => {
    const url = wikimediaSearchUrl('Zuma Rock, Nigeria');
    expect(url).toContain('commons.wikimedia.org');
    expect(url).toContain('gsrnamespace=6');
    expect(url).toContain('gsrlimit=8'); // top-N so the best can be chosen by title
    // query carries the bitmap filter so PDFs/DjVu scans never match
    expect(url).toContain('gsrsearch=Zuma%20Rock%2C%20Nigeria%20filetype%3Abitmap');
    expect(url).toContain('iiprop=url%7Cextmetadata%7Cmediatype');
  });
  it('unsplash: landscape, several hits (for de-dup), encoded query', () => {
    const url = unsplashImageSearchUrl('Nigeria landscape');
    expect(url).toContain('api.unsplash.com/search/photos');
    expect(url).toContain('query=Nigeria%20landscape');
    expect(url).toContain('per_page=5'); // a few, so a claimed photo can be skipped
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

describe('pickWikimediaImage', () => {
  // Commons ranks an elephant #1 for a Kruger query; the lion the caption wants
  // is further down. Title scoring must promote it.
  const krugerResults = {
    query: {
      pages: {
        '10': {
          index: 1,
          title: 'File:Kruger National Park, Elephant 0649.jpg',
          imageinfo: [{ url: 'https://upload/elephant.jpg' }],
        },
        '11': {
          index: 2,
          title: 'File:Male Lion and Cub Chitwa South Africa.jpg', // a lion, but not in Kruger
          imageinfo: [{ url: 'https://upload/chitwa-lion.jpg' }],
        },
        '12': {
          index: 3,
          title: 'File:Lion at Kruger National Park, South Africa.jpg', // the one we want
          imageinfo: [{ url: 'https://upload/kruger-lion.jpg' }],
        },
      },
    },
  };

  it('picks the result whose title best matches the query, not Commons’ #1', () => {
    const hit = pickWikimediaImage(krugerResults, 'lion Kruger National Park South Africa');
    expect(hit?.url).toBe('https://upload/kruger-lion.jpg'); // 6 term hits, beats the Chitwa lion (3) + elephant (3)
  });

  it('falls back to search rank (index) when no title matches / all tie at zero', () => {
    const opaque = {
      query: {
        pages: {
          '2': { index: 2, title: 'File:DSC_0002.jpg', imageinfo: [{ url: 'https://upload/b.jpg' }] },
          '1': { index: 1, title: 'File:DSC_0001.jpg', imageinfo: [{ url: 'https://upload/a.jpg' }] },
        },
      },
    };
    const hit = pickWikimediaImage(opaque, 'lion Kruger');
    expect(hit?.url).toBe('https://upload/a.jpg'); // index 1 wins the all-zero tie
  });

  it('skips a non-bitmap top result and still scores the rest', () => {
    const withPdf = {
      query: {
        pages: {
          '1': {
            index: 1,
            title: 'File:Lion book scan.pdf',
            imageinfo: [{ url: 'https://upload/scan.pdf.jpg', mediatype: 'OFFICE' }],
          },
          '2': {
            index: 2,
            title: 'File:Lion at Kruger.jpg',
            imageinfo: [{ url: 'https://upload/lion.jpg' }],
          },
        },
      },
    };
    expect(pickWikimediaImage(withPdf, 'lion Kruger')?.url).toBe('https://upload/lion.jpg');
  });

  it('skips an already-claimed image (by source URL) so two slots differ', () => {
    const json = {
      query: {
        pages: {
          '1': {
            index: 1,
            title: 'File:Kruger elephant.jpg',
            imageinfo: [{ url: 'https://upload/elephant.jpg', descriptionurl: 'https://commons/elephant' }],
          },
          '2': {
            index: 2,
            title: 'File:Kruger giraffe.jpg',
            imageinfo: [{ url: 'https://upload/giraffe.jpg', descriptionurl: 'https://commons/giraffe' }],
          },
        },
      },
    };
    // with the elephant already used by another slot, the next-best distinct hit wins
    const hit = pickWikimediaImage(json, 'Kruger', new Set(['https://commons/elephant']));
    expect(hit?.url).toBe('https://upload/giraffe.jpg');
  });

  it('returns null for a shapeless response', () => {
    expect(pickWikimediaImage(null, 'x')).toBeNull();
    expect(pickWikimediaImage({ query: { pages: {} } }, 'x')).toBeNull();
  });
});

describe('pickUnsplashImage', () => {
  const json = {
    results: [
      { urls: { regular: 'https://img/1.jpg' }, user: { name: 'A' }, links: { html: 'https://p/1' } },
      { urls: { regular: 'https://img/2.jpg' }, user: { name: 'B' }, links: { html: 'https://p/2' } },
    ],
  };
  it('returns the first result by default', () => {
    expect(pickUnsplashImage(json)?.url).toBe('https://img/1.jpg');
  });
  it('skips a result whose photo page is already claimed', () => {
    expect(pickUnsplashImage(json, new Set(['https://p/1']))?.url).toBe('https://img/2.jpg');
  });
  it('returns null when every result is already claimed', () => {
    expect(pickUnsplashImage(json, new Set(['https://p/1', 'https://p/2']))).toBeNull();
  });
});

describe('candidate lists', () => {
  it('wikimediaCandidates returns all bitmaps best-first by title score', () => {
    const json = {
      query: {
        pages: {
          '1': { index: 1, title: 'File:random.jpg', imageinfo: [{ url: 'https://u/r.jpg' }] },
          '2': { index: 2, title: 'File:lion king.jpg', imageinfo: [{ url: 'https://u/l.jpg' }] },
        },
      },
    };
    expect(wikimediaCandidates(json, 'lion').map((h) => h.url)).toEqual([
      'https://u/l.jpg', // "lion" title scores higher despite lower rank
      'https://u/r.jpg',
    ]);
  });
  it('unsplashCandidates returns results in order, minus excluded', () => {
    const json = {
      results: [
        { urls: { regular: 'https://i/1.jpg' }, user: { name: 'A' }, links: { html: 'https://p/1' } },
        { urls: { regular: 'https://i/2.jpg' }, user: { name: 'B' }, links: { html: 'https://p/2' } },
      ],
    };
    expect(unsplashCandidates(json).map((h) => h.url)).toEqual(['https://i/1.jpg', 'https://i/2.jpg']);
    expect(unsplashCandidates(json, new Set(['https://p/1'])).map((h) => h.url)).toEqual([
      'https://i/2.jpg',
    ]);
  });
});

describe('mergeAiAttempts', () => {
  it('leads with the AI query on both sources, then deduped heuristic fallback', () => {
    const out = mergeAiAttempts({ query: 'lion Mara', altQueries: ['Mara'] }, [
      { source: 'wikimedia', query: 'heuristic' },
      { source: 'unsplash', query: 'lion Mara' }, // exact dup of an AI attempt → dropped
    ]);
    expect(out).toEqual([
      { source: 'wikimedia', query: 'lion Mara' },
      { source: 'unsplash', query: 'lion Mara' },
      { source: 'wikimedia', query: 'Mara' }, // first altQuery
      { source: 'wikimedia', query: 'heuristic' },
    ]);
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
  const wikiEntry: FetchEntry = {
    key: 'countries/ng/landmark-zuma.jpg',
    attempts: [{ source: 'wikimedia', query: 'Zuma Rock' }],
  };
  const stockEntry: FetchEntry = {
    key: 'countries/ng/hero.jpg',
    attempts: [{ source: 'unsplash', query: 'Nigeria' }],
  };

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

  it('tries attempts IN ORDER: Wikimedia first, then Unsplash when Commons finds nothing', async () => {
    const searchJson = vi
      .fn()
      .mockResolvedValueOnce({ query: { pages: {} } }) // wikimedia → nothing
      .mockResolvedValueOnce({
        results: [{ urls: { regular: 'https://img/u.jpg' }, user: { name: 'Ada' } }],
      }); // unsplash → a hit
    const d = deps({ unsplashKey: 'KEY', searchJson });
    const entry: FetchEntry = {
      key: 'countries/ng/gallery-1.jpg',
      attempts: [
        { source: 'wikimedia', query: 'Obscure Subject Nigeria' },
        { source: 'unsplash', query: 'Nigeria' },
      ],
    };
    const res = await fetchEntry(entry, d);
    expect(res.status).toBe('fetched');
    expect(res.source).toBe('unsplash'); // result reflects the attempt that HIT
    expect(res.credit?.source).toBe('unsplash');
    expect(searchJson).toHaveBeenCalledTimes(2);
    expect(String(searchJson.mock.calls[0]![0])).toContain('commons.wikimedia.org'); // Commons first
    expect(String(searchJson.mock.calls[1]![0])).toContain('api.unsplash.com'); // then Unsplash
    expect(d.write).toHaveBeenCalledWith(entry.key, expect.any(Uint8Array));
  });

  it('skips an Unsplash attempt with no key but still tries Wikimedia (no-result, not no-key)', async () => {
    const searchJson = vi.fn(async () => ({ query: { pages: {} } })); // wikimedia → nothing
    const d = deps({ searchJson }); // no unsplashKey
    const entry: FetchEntry = {
      key: 'countries/ng/gallery-1.jpg',
      attempts: [
        { source: 'wikimedia', query: 'x Nigeria' },
        { source: 'unsplash', query: 'x' },
      ],
    };
    const res = await fetchEntry(entry, d);
    expect(res.status).toBe('no-result'); // Commons was searched, just no hit
    expect(searchJson).toHaveBeenCalledTimes(1); // the Unsplash attempt is skipped (no key)
  });

  it('reports no-result only when EVERY attempt finds nothing', async () => {
    const searchJson = vi.fn(async () => ({ query: { pages: {} }, results: [] }));
    const d = deps({ unsplashKey: 'KEY', searchJson });
    const entry: FetchEntry = {
      key: 'countries/ng/gallery-1.jpg',
      attempts: [
        { source: 'wikimedia', query: 'x' },
        { source: 'unsplash', query: 'y' },
      ],
    };
    const res = await fetchEntry(entry, d);
    expect(res.status).toBe('no-result');
    expect(searchJson).toHaveBeenCalledTimes(2); // tried both sources
  });

  it('de-duplicates across entries sharing a `used` set — two "Kruger" slots get DIFFERENT images', async () => {
    // both slots see Commons' same two candidates (elephant #1, giraffe #2)
    const twoKruger = {
      query: {
        pages: {
          '1': {
            index: 1,
            title: 'File:Kruger elephant.jpg',
            imageinfo: [{ url: 'https://upload/elephant.jpg', descriptionurl: 'https://commons/elephant' }],
          },
          '2': {
            index: 2,
            title: 'File:Kruger giraffe.jpg',
            imageinfo: [{ url: 'https://upload/giraffe.jpg', descriptionurl: 'https://commons/giraffe' }],
          },
        },
      },
    };
    const d = deps({ searchJson: vi.fn(async () => twoKruger) });
    const used = new Set<string>();
    const landmark: FetchEntry = {
      key: 'countries/za/landmark-kruger.jpg',
      attempts: [{ source: 'wikimedia', query: 'Kruger National Park' }],
    };
    const fact: FetchEntry = {
      key: 'countries/za/fact-kruger.jpg',
      attempts: [{ source: 'wikimedia', query: 'kruger' }],
    };
    const r1 = await fetchEntry(landmark, d, used);
    const r2 = await fetchEntry(fact, d, used);
    expect(r1.credit?.sourceUrl).toBe('https://commons/elephant'); // first claims #1
    expect(r2.credit?.sourceUrl).toBe('https://commons/giraffe'); // second gets a DIFFERENT image
  });

  // ── AI path (query understanding + vision pick) ──
  const twoCandidates = {
    query: {
      pages: {
        '1': { index: 1, title: 'File:img a.jpg', imageinfo: [{ url: 'https://up/a.jpg', descriptionurl: 'https://c/a' }] },
        '2': { index: 2, title: 'File:img b.jpg', imageinfo: [{ url: 'https://up/b.jpg', descriptionurl: 'https://c/b' }] },
      },
    },
  };

  it('AI path: rewrites the query from the caption, then vision-picks the candidate', async () => {
    const ai = aiStub({ query: '{"query":"lion Maasai Mara","altQueries":[]}', vision: '{"bestIndex":1,"confidence":0.92}' });
    const d = deps({ ai, searchJson: vi.fn(async () => twoCandidates) });
    const entry: FetchEntry = {
      key: 'countries/ke/gallery-1.jpg',
      caption: 'A lion in the Maasai Mara',
      country: 'Kenya',
      attempts: [{ source: 'wikimedia', query: 'heuristic-query' }],
    };
    const res = await fetchEntry(entry, d);
    expect(res.status).toBe('fetched');
    expect(res.credit?.query).toBe('lion Maasai Mara'); // AI query led the attempts
    expect(res.credit?.sourceUrl).toBe('https://c/b'); // vision chose index 1
    expect(res.confidence).toBe(0.92);
    expect(res.review).toBe(false);
  });

  it('flags a LOW-confidence vision pick for review', async () => {
    const ai = aiStub({ vision: '{"bestIndex":0,"confidence":0.4}' });
    const d = deps({ ai, searchJson: vi.fn(async () => twoCandidates) });
    const entry: FetchEntry = {
      key: 'countries/ke/gallery-1.jpg',
      caption: 'x',
      country: 'Kenya',
      attempts: [{ source: 'wikimedia', query: 'q' }],
    };
    const res = await fetchEntry(entry, d);
    expect(res.review).toBe(true);
    expect(res.confidence).toBe(0.4);
  });

  it('falls back to the title-best when the vision reply is unparseable (model glitch)', async () => {
    const ai = aiStub({ vision: 'not json at all' }); // parseVisionResponse → null
    const d = deps({ ai, searchJson: vi.fn(async () => twoCandidates) });
    const entry: FetchEntry = {
      key: 'countries/ke/gallery-1.jpg',
      caption: 'x',
      country: 'Kenya',
      attempts: [{ source: 'wikimedia', query: 'q' }],
    };
    const res = await fetchEntry(entry, d);
    expect(res.status).toBe('fetched');
    expect(res.credit?.sourceUrl).toBe('https://c/a'); // candidates[0] (title-best)
    expect(res.confidence).toBeUndefined();
    expect(res.review).toBe(false);
  });

  it('when vision REJECTS every candidate, reports no-result (better than a wrong image)', async () => {
    const ai = aiStub({ vision: '{"bestIndex":-1,"confidence":0}' });
    // no unsplashKey → the AI unsplash attempt is skipped; both wikimedia attempts reject
    const d = deps({ ai, searchJson: vi.fn(async () => twoCandidates) });
    const entry: FetchEntry = {
      key: 'countries/ke/gallery-1.jpg',
      caption: 'x',
      country: 'Kenya',
      attempts: [{ source: 'wikimedia', query: 'q' }],
    };
    const res = await fetchEntry(entry, d);
    expect(res.status).toBe('no-result');
    expect(d.write).not.toHaveBeenCalled();
  });
});
