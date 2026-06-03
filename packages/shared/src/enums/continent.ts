// Continent model — 7 total, with North & South America as SEPARATE continents
// (decided 2026-05-31, OI-16). The 6 inhabited ("touchable") continents drive
// the A10 `continental` achievement (threshold 6); Antarctica has no V1 content.
// REST Countries' single "Americas" region is split by subregion in the content
// pipeline (see `content/fetch/sources.ts → resolveContinent`).
export const CONTINENTS = [
  'Africa',
  'Asia',
  'Europe',
  'North America',
  'South America',
  'Oceania',
  'Antarctica',
] as const;

export type Continent = (typeof CONTINENTS)[number];

// "Touchable" continents for the A10 achievement — does not include Antarctica.
export const TOUCHABLE_CONTINENTS = [
  'Africa',
  'Asia',
  'Europe',
  'North America',
  'South America',
  'Oceania',
] as const satisfies readonly Continent[];

export type TouchableContinent = (typeof TOUCHABLE_CONTINENTS)[number];

/**
 * Dedupe a list of continents and return them in canonical `CONTINENTS` order,
 * so the same SET of continents always serializes identically — keeping cache
 * keys (server) and React Query keys (client) stable regardless of input order
 * or repeats. Used by the multi-select country filter (F-12).
 */
export function normalizeContinents(values: readonly Continent[]): Continent[] {
  const set = new Set(values);
  return CONTINENTS.filter((c) => set.has(c));
}
