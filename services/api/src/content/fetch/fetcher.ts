// E-02 — orchestrates the per-country fetch: pull from each source (via the
// 7-day cache), build the skeleton, write `content/countries/{code}.yaml`.
// All effects (fetch, clock, cache/out dirs, keys) are injected so the whole
// flow is deterministic under test.

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { cachedFetchJson } from './cache.js';
import {
  mapRestCountries,
  mapUnsplashCandidates,
  mapWikipediaExtract,
  mapWorldBankPopulation,
} from './sources.js';
import { renderSkeletonYaml } from './skeleton.js';

// ── URL builders (pure, exported for testing) ────────────────────────────────

export function restCountriesUrl(code: string): string {
  return `https://restcountries.com/v3.1/alpha/${encodeURIComponent(code)}`;
}
export function worldBankPopulationUrl(code: string): string {
  return `https://api.worldbank.org/v2/country/${encodeURIComponent(code)}/indicator/SP.POP.TOTL?format=json&mrnev=1`;
}
export function wikipediaSummaryUrl(name: string): string {
  return `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(name)}`;
}
export function unsplashSearchUrl(name: string): string {
  const q = encodeURIComponent(`${name} landscape`);
  return `https://api.unsplash.com/search/photos?query=${q}&orientation=landscape&per_page=12`;
}

export interface FetchCountryDeps {
  fetch: typeof globalThis.fetch;
  cacheDir: string;
  outDir: string;
  now?: () => number;
  ttlMs?: number;
  unsplashKey?: string;
}

export interface FetchReport {
  code: string;
  file: string;
  sources: {
    restCountries: boolean;
    worldBank: boolean;
    wikipedia: boolean;
    unsplash: boolean;
  };
}

/** Fetch one country and write its skeleton YAML. Throws only if REST Countries
 *  (the one indispensable source) is unavailable; other sources degrade. */
export async function fetchCountry(code: string, deps: FetchCountryDeps): Promise<FetchReport> {
  const cc = code.toUpperCase();
  const base = { fetch: deps.fetch, cacheDir: deps.cacheDir, ttlMs: deps.ttlMs, now: deps.now };

  const restJson = await cachedFetchJson(restCountriesUrl(cc), base);
  if (restJson == null) {
    throw new Error(`REST Countries returned no usable data for "${cc}".`);
  }
  const auto = mapRestCountries(restJson);

  const wbJson = await cachedFetchJson(worldBankPopulationUrl(cc), base);
  const wbPopulation = wbJson != null ? mapWorldBankPopulation(wbJson) : null;
  if (wbPopulation != null) auto.population = wbPopulation;

  const wikiJson = await cachedFetchJson(wikipediaSummaryUrl(auto.name), base);
  const wikipediaExtract = wikiJson != null ? mapWikipediaExtract(wikiJson) : null;

  let imageCandidates: string[] = [];
  let unsplash = false;
  if (deps.unsplashKey) {
    const usJson = await cachedFetchJson(unsplashSearchUrl(auto.name), {
      ...base,
      headers: { Authorization: `Client-ID ${deps.unsplashKey}` },
    });
    if (usJson != null) {
      imageCandidates = mapUnsplashCandidates(usJson);
      unsplash = true;
    }
  }

  const yaml = renderSkeletonYaml({ auto, wikipediaExtract, imageCandidates });
  await fs.mkdir(deps.outDir, { recursive: true });
  const file = path.join(deps.outDir, `${cc.toLowerCase()}.yaml`);
  await fs.writeFile(file, yaml, 'utf8');

  return {
    code: cc,
    file,
    sources: {
      restCountries: true,
      worldBank: wbPopulation != null,
      wikipedia: wikipediaExtract != null,
      unsplash,
    },
  };
}
