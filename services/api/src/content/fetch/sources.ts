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

/** REST Countries `region` → our continent enum. */
const REGION_TO_CONTINENT: Record<string, Continent> = {
  Africa: 'Africa',
  Americas: 'Americas',
  Asia: 'Asia',
  Europe: 'Europe',
  Oceania: 'Oceania',
  Antarctic: 'Antarctica',
};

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
  const continent = c.region ? REGION_TO_CONTINENT[c.region] : undefined;
  if (!continent) {
    throw new Error(
      `Unmapped REST Countries region "${c.region ?? ''}" for ${c.cca2.toUpperCase()}; set continent manually.`,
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
    results: z.array(z.object({ urls: z.object({ regular: z.string() }).passthrough() }).passthrough()),
  })
  .passthrough();

/** Unsplash search → candidate image URLs (author picks hero + 9 gallery). */
export function mapUnsplashCandidates(json: unknown): string[] {
  const parsed = UnsplashSearchSchema.safeParse(json);
  return parsed.success ? parsed.data.results.map((r) => r.urls.regular) : [];
}

/** Continents kept exported for tests / future callers. */
export const SUPPORTED_REGIONS = Object.keys(REGION_TO_CONTINENT);
export { CONTINENTS };
