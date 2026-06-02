// E-02 — pure mappers from free public-API responses to our auto-fillable
// country fields. Each mapper parses the external JSON at the I/O boundary with
// a tolerant Zod schema (only the fields we consume) and returns typed data, so
// the rest of the pipeline never touches `unknown`.
//
// Sources (02-STACK §7): REST Countries v3.1, World Bank SP.POP.TOTL,
// Wikipedia REST summary. Unsplash/OpenWeather live in the orchestrator behind
// their API keys.

import { z } from 'zod';
import { CONTINENTS, type Continent } from '@wandolo/shared';

/** The subset of a country a fetch can fill automatically; editorial fields
 *  (facts, culture, tagline, …) are left for the author. */
export interface AutoFilledCountry {
  code: string;
  code3: string;
  name: string;
  officialName: string;
  continent: Continent;
  region: string | null;
  capital: string | null;
  population: number | null;
  areaKm2: number | null;
  flagUrl: string | null;
  languages: string[];
  currencies: Array<{ code: string; name: string; symbol: string }>;
  timezones: string[];
}

/** REST Countries `region` → our continent enum, for the regions that map 1:1.
 *  The "Americas" region is handled separately (it spans two of our continents
 *  and must be split by `subregion` — see `resolveContinent`). */
const REGION_TO_CONTINENT: Record<string, Continent> = {
  Africa: 'Africa',
  Asia: 'Asia',
  Europe: 'Europe',
  Oceania: 'Oceania',
  Antarctic: 'Antarctica',
};

/** REST Countries' `region: "Americas"` spans North + South America. Map its
 *  `subregion` onto our two continents (Central America + Caribbean belong to
 *  North America in the standard 7-continent model). */
const AMERICAS_SUBREGION_TO_CONTINENT: Record<string, Continent> = {
  'North America': 'North America',
  'Central America': 'North America',
  Caribbean: 'North America',
  'South America': 'South America',
};

const AMERICAS_REGION = 'Americas';

/** Resolve our continent from REST Countries `region` (+ `subregion` for the
 *  Americas). Returns `undefined` for anything unmapped so the caller fails
 *  loudly rather than guessing a wrong-but-enum-valid continent. */
export function resolveContinent(
  region: string | undefined,
  subregion: string | undefined,
): Continent | undefined {
  if (!region) return undefined;
  if (region === AMERICAS_REGION) {
    return subregion ? AMERICAS_SUBREGION_TO_CONTINENT[subregion] : undefined;
  }
  return REGION_TO_CONTINENT[region];
}

const RestCountrySchema = z
  .object({
    name: z.object({ common: z.string(), official: z.string() }).passthrough(),
    cca2: z.string(),
    cca3: z.string(),
    region: z.string().optional(),
    subregion: z.string().optional(),
    capital: z.array(z.string()).optional(),
    population: z.number().optional(),
    area: z.number().optional(),
    languages: z.record(z.string()).optional(),
    currencies: z.record(z.object({ name: z.string(), symbol: z.string().optional() }).passthrough()).optional(),
    timezones: z.array(z.string()).optional(),
    flags: z.object({ svg: z.string().optional(), png: z.string().optional() }).passthrough().optional(),
  })
  .passthrough();

/** REST Countries `/alpha/{code}` returns a single-element array. */
export function mapRestCountries(json: unknown): AutoFilledCountry {
  const arr = z.array(RestCountrySchema).min(1).parse(json);
  const c = arr[0]!;
  // Fail loudly rather than silently defaulting an unmapped region to a wrong
  // (but enum-valid) continent that `content:validate` couldn't catch. All 50
  // V1 countries map cleanly; an unmapped region means "author it by hand".
  const continent = resolveContinent(c.region, c.subregion);
  if (!continent) {
    const where =
      c.region === AMERICAS_REGION ? ` / subregion "${c.subregion ?? ''}"` : '';
    throw new Error(
      `Unmapped REST Countries region "${c.region ?? ''}"${where} for ${c.cca2.toUpperCase()}; set continent manually.`,
    );
  }
  return {
    code: c.cca2.toUpperCase(),
    code3: c.cca3.toUpperCase(),
    name: c.name.common,
    officialName: c.name.official,
    continent,
    region: c.subregion ?? c.region ?? null,
    capital: c.capital?.[0] ?? null,
    population: c.population ?? null,
    areaKm2: c.area ?? null,
    flagUrl: c.flags?.svg ?? c.flags?.png ?? null,
    languages: c.languages ? Object.values(c.languages) : [],
    currencies: c.currencies
      ? Object.entries(c.currencies).map(([code, v]) => ({
          code,
          name: v.name,
          symbol: v.symbol ?? code,
        }))
      : [],
    timezones: c.timezones ?? [],
  };
}

const WorldBankSchema = z.tuple([
  z.object({}).passthrough(),
  z.array(z.object({ value: z.number().nullable() }).passthrough()),
]);

/** World Bank `SP.POP.TOTL?mrnev=1` → most recent non-null population. */
export function mapWorldBankPopulation(json: unknown): number | null {
  const parsed = WorldBankSchema.safeParse(json);
  if (!parsed.success) return null;
  for (const row of parsed.data[1]) {
    if (typeof row.value === 'number') return row.value;
  }
  return null;
}

const WikipediaSummarySchema = z.object({ extract: z.string().optional() }).passthrough();

/** Wikipedia REST summary → plain-text extract (tagline/whyVisit candidate). */
export function mapWikipediaExtract(json: unknown): string | null {
  const parsed = WikipediaSummarySchema.safeParse(json);
  return parsed.success ? parsed.data.extract ?? null : null;
}

const UnsplashSearchSchema = z
  .object({
    results: z.array(
      z
        .object({
          urls: z.object({ regular: z.string() }).passthrough(),
          user: z.object({ name: z.string() }).partial().passthrough().optional(),
          links: z
            .object({ html: z.string(), download_location: z.string() })
            .partial()
            .passthrough()
            .optional(),
        })
        .passthrough(),
    ),
  })
  .passthrough();

/** One Unsplash photo with the fields needed to download + attribute it.
 *  `downloadLocation` must be pinged when the photo is used (Unsplash API terms). */
export interface UnsplashResult {
  url: string;
  author: string;
  pageUrl: string;
  downloadLocation: string;
}

/** Unsplash search → typed results (url + attribution + download-trigger). */
export function mapUnsplashResults(json: unknown): UnsplashResult[] {
  const parsed = UnsplashSearchSchema.safeParse(json);
  if (!parsed.success) return [];
  return parsed.data.results.map((r) => ({
    url: r.urls.regular,
    author: r.user?.name ?? '',
    pageUrl: r.links?.html ?? '',
    downloadLocation: r.links?.download_location ?? '',
  }));
}

/** Unsplash search → candidate image URLs (author picks hero + 9 gallery). */
export function mapUnsplashCandidates(json: unknown): string[] {
  return mapUnsplashResults(json).map((r) => r.url);
}

/** REST Countries regions we can resolve (the Americas needs a subregion). */
export const SUPPORTED_REGIONS = [...Object.keys(REGION_TO_CONTINENT), AMERICAS_REGION];
export { CONTINENTS };
