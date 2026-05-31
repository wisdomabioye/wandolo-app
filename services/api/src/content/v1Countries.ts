// E-06 — the canonical 50-country V1 launch set (`05-FEATURES-V1 §F3`).
//
// Single source of truth: the `content/countries/_v1-list.md` tracker, the
// `content:fetch` loop (E-02), and seed tooling all read THIS array, so the
// human-facing list can never silently drift from code. Codes are the
// spec-assigned ISO-3166-1 alpha-2 set; continents use the shared enum
// (the spec's editorial "Other" bucket — IS, MG — is folded into the real
// continent each belongs to).

import { CONTINENTS, type Continent } from '@wandolo/shared';

export interface V1Country {
  /** ISO 3166-1 alpha-2, uppercase. */
  code: string;
  name: string;
  continent: Continent;
  /** One of the 5 pilot countries authored by hand first (E-03). */
  pilot: boolean;
}

const PILOTS = new Set(['NG', 'JP', 'BR', 'FR', 'AU']);

/** Internal authoring table — `[code, name, continent]`, grouped by continent. */
const TABLE: ReadonlyArray<readonly [string, string, Continent]> = [
  // Africa (11)
  ['NG', 'Nigeria', 'Africa'],
  ['ZA', 'South Africa', 'Africa'],
  ['EG', 'Egypt', 'Africa'],
  ['KE', 'Kenya', 'Africa'],
  ['MA', 'Morocco', 'Africa'],
  ['GH', 'Ghana', 'Africa'],
  ['ET', 'Ethiopia', 'Africa'],
  ['TZ', 'Tanzania', 'Africa'],
  ['SN', 'Senegal', 'Africa'],
  ['RW', 'Rwanda', 'Africa'],
  ['MG', 'Madagascar', 'Africa'],
  // Europe (13)
  ['GB', 'United Kingdom', 'Europe'],
  ['FR', 'France', 'Europe'],
  ['DE', 'Germany', 'Europe'],
  ['IT', 'Italy', 'Europe'],
  ['ES', 'Spain', 'Europe'],
  ['NL', 'Netherlands', 'Europe'],
  ['SE', 'Sweden', 'Europe'],
  ['GR', 'Greece', 'Europe'],
  ['PT', 'Portugal', 'Europe'],
  ['CH', 'Switzerland', 'Europe'],
  ['IE', 'Ireland', 'Europe'],
  ['PL', 'Poland', 'Europe'],
  ['IS', 'Iceland', 'Europe'],
  // Asia (12)
  ['JP', 'Japan', 'Asia'],
  ['CN', 'China', 'Asia'],
  ['IN', 'India', 'Asia'],
  ['KR', 'South Korea', 'Asia'],
  ['TH', 'Thailand', 'Asia'],
  ['VN', 'Vietnam', 'Asia'],
  ['ID', 'Indonesia', 'Asia'],
  ['SG', 'Singapore', 'Asia'],
  ['AE', 'United Arab Emirates', 'Asia'],
  ['TR', 'Türkiye', 'Asia'],
  ['IL', 'Israel', 'Asia'],
  ['NP', 'Nepal', 'Asia'],
  // North America (5) — incl. Central America (CR) + Caribbean (JM)
  ['US', 'United States', 'North America'],
  ['CA', 'Canada', 'North America'],
  ['MX', 'Mexico', 'North America'],
  ['JM', 'Jamaica', 'North America'],
  ['CR', 'Costa Rica', 'North America'],
  // South America (5)
  ['BR', 'Brazil', 'South America'],
  ['AR', 'Argentina', 'South America'],
  ['CO', 'Colombia', 'South America'],
  ['PE', 'Peru', 'South America'],
  ['CL', 'Chile', 'South America'],
  // Oceania (4)
  ['AU', 'Australia', 'Oceania'],
  ['NZ', 'New Zealand', 'Oceania'],
  ['FJ', 'Fiji', 'Oceania'],
  ['PG', 'Papua New Guinea', 'Oceania'],
];

export const V1_COUNTRIES: readonly V1Country[] = TABLE.map(([code, name, continent]) => ({
  code,
  name,
  continent,
  pilot: PILOTS.has(code),
}));

/** Total countries shipping in V1. */
export const V1_COUNTRY_COUNT = V1_COUNTRIES.length;

/** Count per continent, e.g. for the launch tracker + sanity checks. */
export function v1CountByContinent(): Record<Continent, number> {
  const counts = Object.fromEntries(CONTINENTS.map((c) => [c, 0])) as Record<Continent, number>;
  for (const c of V1_COUNTRIES) counts[c.continent] += 1;
  return counts;
}
