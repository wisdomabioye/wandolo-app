// Where content comes from: the newest catalog we have on the device, falling
// back to the one bundled with the app. `refreshCatalog` pulls a newer one from
// GitHub Pages in the background; failures are silent and retried next launch.

import {
  CatalogManifestSchema,
  assembleCatalog,
  parseCatalog,
  type Catalog,
  type CatalogFiles,
} from '@wandolo/shared';
import bundled from '@/assets/content/catalog.json';
import { getEnv } from '../config/env';
import { MMKV_KEYS } from '../storage/keys';
import { mmkv } from '../storage/mmkv';

interface Loaded {
  /** As downloaded: unchanged parts are reused by the next update. */
  raw: unknown;
  catalog: Catalog;
}

/** The parts of a raw catalog an update can keep. */
type Raw = Record<string, unknown> & {
  files: CatalogFiles;
  countries: { id: string; code: string }[];
  questions: { countryId: string }[];
};

let current: Loaded | null = null;

/** Parts added to the content since it began. A published catalog lacking one
 *  that is already here was made by content older than this app. */
const ADDED_PARTS: readonly ((catalog: Catalog) => boolean)[] = [
  (c) => c.atlas.length > 0,
  (c) => c.atlas.some((entry) => entry.areaKm2 !== undefined),
];

function contentUrl(): string {
  return getEnv().EXPO_PUBLIC_CONTENT_URL.replace(/\/+$/, '');
}

function parse(raw: unknown): Loaded {
  return { raw, catalog: parseCatalog(raw, contentUrl()) };
}

function cached(): Loaded | null {
  const raw = mmkv().getString(MMKV_KEYS.catalog);
  if (!raw) return null;
  try {
    return parse(JSON.parse(raw));
  } catch {
    return null;
  }
}

/** A newer app can ship a newer snapshot than an old download, so the download
 *  is only kept while it was made against the snapshot now bundled. */
function load(): Loaded {
  const fresh = mmkv().getString(MMKV_KEYS.catalogBase) === bundled.contentVersion;
  return (fresh ? cached() : null) ?? parse(bundled);
}

export function getCatalog(): Catalog {
  current ??= load();
  return current.catalog;
}

/** Returns true when a newer catalog replaced the current one. Only the files
 *  that changed are downloaded, and nothing is kept unless all of them arrive. */
export async function refreshCatalog(
  doFetch: typeof globalThis.fetch = globalThis.fetch,
): Promise<boolean> {
  const base = contentUrl();
  const getJson = async (file: string): Promise<any> => {
    const res = await doFetch(`${base}/${file}`);
    if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`);
    return res.json();
  };
  try {
    const version = getCatalog().contentVersion;
    // The query string skips the Pages CDN's short-lived cache.
    const manifest = CatalogManifestSchema.parse(await getJson(`manifest.json?t=${Date.now()}`));
    if (manifest.contentVersion === version) return false;

    const have = current!.raw as Raw;
    const index = manifest.index === have.files.index ? have : await getJson(manifest.index);
    const docs = await Promise.all(
      Object.entries(manifest.countries).map(([code, file]) => {
        const country = have.countries.find((c) => c.code === code);
        if (!country || have.files.countries[code] !== file) return getJson(file);
        return {
          country,
          questions: have.questions.filter((q) => q.countryId === country.id),
        };
      }),
    );
    const next = parse(assembleCatalog(manifest, index, docs));
    // Never swap in an empty catalog, or one that has lost a part.
    const lost = ADDED_PARTS.some((has) => has(current!.catalog) && !has(next.catalog));
    if (next.catalog.countries.length === 0 || lost) return false;
    mmkv().set(MMKV_KEYS.catalog, JSON.stringify(next.raw));
    mmkv().set(MMKV_KEYS.catalogBase, bundled.contentVersion);
    current = next;
    return true;
  } catch {
    return false;
  }
}

/** Test-only. */
export function _resetCatalog(): void {
  current = null;
}
