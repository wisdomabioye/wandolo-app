import { beforeEach, describe, expect, it, vi } from 'vitest';

const store = new Map<string, string>();
vi.mock('../storage/mmkv', () => ({
  mmkv: () => ({
    getString: (k: string) => store.get(k),
    set: (k: string, v: string) => void store.set(k, v),
  }),
}));

import { decodeCountry, emptyProgress, startChallenge, topicSession } from '@wandolo/shared';
import bundled from '@/assets/content/catalog.json';
import { loadWorld } from '@/atlas/world';
import { MMKV_KEYS } from '../storage/keys';
import { _resetCatalog, getCatalog, refreshCatalog } from './catalog';

type Bundled = typeof bundled;

/** Serves `catalog` split into the files the content build publishes. */
function server(catalog: Bundled, version = catalog.contentVersion, changed: string[] = []) {
  const requested: string[] = [];
  const countries = Object.fromEntries(
    catalog.countries.map((c) => [
      c.code,
      changed.includes(c.code) ? `countries/${c.code}.json?v=new` : (bundled.files.countries as Record<string, string>)[c.code]!,
    ]),
  );
  const fetch = vi.fn(async (url: string) => {
    requested.push(url.split('/v1/')[1]!);
    return {
      ok: true,
      json: async () => {
        if (url.includes('manifest.json')) {
          return { schemaVersion: 1, contentVersion: version, index: bundled.files.index, countries };
        }
        const code = /countries\/([A-Z]{2})/.exec(url)![1];
        const country = catalog.countries.find((c) => c.code === code)!;
        return { country, questions: catalog.questions.filter((q) => q.countryId === country.id) };
      },
    };
  }) as unknown as typeof globalThis.fetch;
  return Object.assign(fetch, { requested });
}

beforeEach(() => {
  store.clear();
  _resetCatalog();
});

// This is the contract check between the content build and the app's reader:
// every bundled entry must survive parsing, or it would silently disappear.
describe('bundled catalog', () => {
  it('parses without dropping any entry', () => {
    const catalog = getCatalog();
    expect(catalog.countries).toHaveLength(bundled.countries.length);
    expect(catalog.questions).toHaveLength(bundled.questions.length);
    expect(catalog.achievements).toHaveLength(bundled.achievements.length);
    expect(catalog.paths).toHaveLength(bundled.paths.length);
    expect(catalog.credits).toHaveLength(bundled.credits.length);
    expect(catalog.collections).toHaveLength(bundled.collections.length);
    expect(catalog.themes).toHaveLength(bundled.themes.length);
  });

  it('only asks the map for countries it can draw', () => {
    const onMap = loadWorld().countries;
    const asked = getCatalog()
      .questions.filter((q) => q.type === 'map_tap')
      .map((q) => decodeCountry(q.correctIndex));
    expect(asked.length).toBeGreaterThan(0);
    expect(asked.filter((code) => !onMap.has(code))).toEqual([]);
  });

  it('can start every session the content allows', () => {
    const catalog = getCatalog();
    const state = emptyProgress();
    for (const c of catalog.countries) {
      expect(startChallenge(catalog, state, c.code).questions).toHaveLength(5);
    }
    for (const t of catalog.taxonomy.topics) {
      expect(startChallenge(catalog, state, topicSession(t.slug)).questions.length).toBeGreaterThan(0);
    }
  });

  it('points images at the content site', () => {
    expect(getCatalog().countries[0]!.heroImageUrl).toMatch(/^https:\/\/.+\/v1\/images\/.+\?v=/);
  });
});

describe('refreshCatalog', () => {
  it('does nothing when the version is unchanged', async () => {
    expect(await refreshCatalog(server(bundled))).toBe(false);
    expect(store.size).toBe(0);
  });

  it('downloads only the files that changed, and remembers the result', async () => {
    const renamed = {
      ...bundled,
      countries: bundled.countries.map((c) => (c.code === 'NG' ? { ...c, name: 'Renamed' } : c)),
    };
    const fetch = server(renamed, 'next', ['NG']);
    expect(await refreshCatalog(fetch)).toBe(true);
    expect(fetch.requested.slice(1)).toEqual(['countries/NG.json?v=new']);
    expect(getCatalog().questions).toHaveLength(bundled.questions.length);
    _resetCatalog();
    expect(getCatalog().contentVersion).toBe('next');
    expect(getCatalog().countries.find((c) => c.code === 'NG')!.name).toBe('Renamed');
  });

  it('drops a download made against an older bundled snapshot', () => {
    store.set(MMKV_KEYS.catalog, JSON.stringify({ ...bundled, contentVersion: 'old' }));
    store.set(MMKV_KEYS.catalogBase, 'an-older-snapshot');
    expect(getCatalog().contentVersion).toBe(bundled.contentVersion);
  });

  it('keeps the current catalog when offline or handed an empty one', async () => {
    const offline = vi.fn(async () => {
      throw new Error('offline');
    }) as unknown as typeof fetch;
    expect(await refreshCatalog(offline)).toBe(false);
    expect(await refreshCatalog(server({ ...bundled, countries: [] }, 'x'))).toBe(false);
    expect(getCatalog().countries.length).toBe(bundled.countries.length);
  });

  /** Serves a newer version whose index lists `atlas` instead. */
  const published = (atlas: unknown) =>
    vi.fn(async (url: string) => ({
      ok: true,
      json: async () => {
        if (url.includes('manifest.json')) {
          const index = 'index.json?v=older';
          return { schemaVersion: 1, contentVersion: 'older', index, countries: bundled.files.countries };
        }
        return { ...bundled, atlas };
      },
    })) as unknown as typeof globalThis.fetch;

  it.each([
    ['the country list', undefined],
    ['the areas', bundled.atlas.map((entry) => ({ ...entry, areaKm2: undefined }))],
  ])('keeps what it has when the published content lacks %s', async (_, atlas) => {
    expect(await refreshCatalog(published(atlas))).toBe(false);
    expect(getCatalog().contentVersion).toBe(bundled.contentVersion);
  });
});
