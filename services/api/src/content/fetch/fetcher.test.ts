import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { parse as parseYaml } from 'yaml';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  fetchCountry,
  restCountriesUrl,
  unsplashSearchUrl,
  wikipediaSummaryUrl,
  worldBankPopulationUrl,
} from './fetcher.js';

interface Route {
  match: string;
  body: unknown;
  status?: number;
}

function makeFetch(routes: Route[]) {
  const seen: Array<{ url: string; headers: Record<string, string> }> = [];
  const fn = vi.fn(async (url: string | URL, init?: RequestInit) => {
    const u = String(url);
    seen.push({ url: u, headers: (init?.headers as Record<string, string>) ?? {} });
    const route = routes.find((r) => u.includes(r.match));
    if (!route) return new Response('', { status: 404 });
    return new Response(JSON.stringify(route.body), {
      status: route.status ?? 200,
      headers: { 'content-type': 'application/json' },
    });
  });
  return { fetch: fn as unknown as typeof globalThis.fetch, mock: fn, seen };
}

const REST_BODY = [
  {
    name: { common: 'Nigeria', official: 'Federal Republic of Nigeria' },
    cca2: 'NG',
    cca3: 'NGA',
    region: 'Africa',
    subregion: 'Western Africa',
    capital: ['Abuja'],
    population: 206139589,
    area: 923768,
    languages: { eng: 'English' },
    currencies: { NGN: { name: 'Nigerian naira', symbol: '₦' } },
    timezones: ['UTC+01:00'],
    flags: { svg: 'https://flagcdn.com/ng.svg' },
  },
];
const WB_BODY = [{ page: 1 }, [{ value: 210_000_000, date: '2023' }]];
const WIKI_BODY = { extract: 'Nigeria is a country in West Africa.' };

let cacheDir: string;
let outDir: string;
beforeEach(() => {
  cacheDir = mkdtempSync(path.join(tmpdir(), 'wandolo-fc-cache-'));
  outDir = mkdtempSync(path.join(tmpdir(), 'wandolo-fc-out-'));
});
afterEach(() => {
  rmSync(cacheDir, { recursive: true, force: true });
  rmSync(outDir, { recursive: true, force: true });
});

describe('fetchCountry', () => {
  it('writes a skeleton from all keyless sources; World Bank overrides population', async () => {
    const { fetch } = makeFetch([
      { match: 'restcountries.com', body: REST_BODY },
      { match: 'worldbank.org', body: WB_BODY },
      { match: 'wikipedia.org', body: WIKI_BODY },
    ]);
    const report = await fetchCountry('ng', { fetch, cacheDir, outDir, now: () => 0 });

    expect(report.sources).toEqual({
      restCountries: true,
      worldBank: true,
      wikipedia: true,
      unsplash: false,
    });
    expect(path.basename(report.file)).toBe('ng.yaml');

    const text = readFileSync(report.file, 'utf8');
    expect(text).toContain('Nigeria is a country in West Africa.'); // wiki extract in header
    const doc = parseYaml(text) as { code: string; population: number; tagline: string };
    expect(doc.code).toBe('NG');
    expect(doc.population).toBe(210_000_000); // World Bank override, not REST's 206M
    expect(doc.tagline).toBe(''); // editorial blank
  });

  it('makes zero network calls on a cached re-run', async () => {
    const { fetch, mock } = makeFetch([
      { match: 'restcountries.com', body: REST_BODY },
      { match: 'worldbank.org', body: WB_BODY },
      { match: 'wikipedia.org', body: WIKI_BODY },
    ]);
    await fetchCountry('ng', { fetch, cacheDir, outDir, now: () => 0 });
    const callsAfterFirst = mock.mock.calls.length;
    await fetchCountry('ng', { fetch, cacheDir, outDir, now: () => 1000 });
    expect(mock.mock.calls.length).toBe(callsAfterFirst); // all served from cache
  });

  it('marks World Bank + Wikipedia unavailable on failure and falls back to REST population', async () => {
    const { fetch } = makeFetch([
      { match: 'restcountries.com', body: REST_BODY },
      { match: 'worldbank.org', body: {}, status: 500 },
      { match: 'wikipedia.org', body: {}, status: 404 },
    ]);
    const report = await fetchCountry('ng', { fetch, cacheDir, outDir, now: () => 0 });
    expect(report.sources).toEqual({
      restCountries: true,
      worldBank: false,
      wikipedia: false,
      unsplash: false,
    });
    const doc = parseYaml(readFileSync(report.file, 'utf8')) as { population: number };
    expect(doc.population).toBe(206139589); // REST value, no World Bank override
  });

  it('leaves unsplash false when the key is set but the call fails', async () => {
    const { fetch } = makeFetch([
      { match: 'restcountries.com', body: REST_BODY },
      { match: 'worldbank.org', body: WB_BODY },
      { match: 'wikipedia.org', body: WIKI_BODY },
      { match: 'api.unsplash.com', body: {}, status: 401 },
    ]);
    const report = await fetchCountry('ng', {
      fetch,
      cacheDir,
      outDir,
      now: () => 0,
      unsplashKey: 'k',
    });
    expect(report.sources.unsplash).toBe(false);
  });

  it('throws when REST Countries is unavailable', async () => {
    const { fetch } = makeFetch([{ match: 'restcountries.com', body: {}, status: 500 }]);
    await expect(fetchCountry('ng', { fetch, cacheDir, outDir })).rejects.toThrow(/REST Countries/);
  });

  it('includes Unsplash candidates and sends the Client-ID header when a key is set', async () => {
    const { fetch, seen } = makeFetch([
      { match: 'restcountries.com', body: REST_BODY },
      { match: 'worldbank.org', body: WB_BODY },
      { match: 'wikipedia.org', body: WIKI_BODY },
      { match: 'api.unsplash.com', body: { results: [{ urls: { regular: 'https://img/uns1' } }] } },
    ]);
    const report = await fetchCountry('ng', {
      fetch,
      cacheDir,
      outDir,
      now: () => 0,
      unsplashKey: 'secret-key',
    });
    expect(report.sources.unsplash).toBe(true);
    expect(readFileSync(report.file, 'utf8')).toContain('https://img/uns1');
    const unsplashCall = seen.find((s) => s.url.includes('api.unsplash.com'))!;
    expect(unsplashCall.headers.Authorization).toBe('Client-ID secret-key');
  });
});

describe('URL builders', () => {
  it('build the documented endpoints', () => {
    expect(restCountriesUrl('NG')).toBe('https://restcountries.com/v3.1/alpha/NG');
    expect(worldBankPopulationUrl('NG')).toContain('/country/NG/indicator/SP.POP.TOTL');
    expect(wikipediaSummaryUrl('South Korea')).toContain('South%20Korea');
    expect(unsplashSearchUrl('Nigeria')).toContain('query=Nigeria%20landscape');
  });
});
