// What to show for any spot on the globe: one of the listed countries, or a
// territory that only the map knows.

import { fold, type AtlasEntry } from '@wandolo/shared';
import type { AtlasCountry } from './types';

export interface Place {
  code: string;
  name: string;
  continent: string;
  flagUrl: string | null;
  /** False for territories, which the quizzes leave out. */
  listed: boolean;
}

export function placeOf(country: AtlasCountry, entries: ReadonlyMap<string, AtlasEntry>): Place {
  const entry = entries.get(country.code);
  const { code, name, continent } = entry ?? country;
  return { code, name, continent, flagUrl: entry?.flagUrl ?? null, listed: Boolean(entry) };
}

export function countByContinent(items: Iterable<{ continent: string }>): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const { continent } of items) counts[continent] = (counts[continent] ?? 0) + 1;
  return counts;
}

/** The listed countries of a continent, by name. */
export function countriesIn(
  entries: ReadonlyMap<string, AtlasEntry>,
  continent: string,
): AtlasEntry[] {
  return [...entries.values()]
    .filter((e) => e.continent === continent)
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Countries whose name holds `query`, by name; in `continents`, if any. */
export function searchCountries(
  entries: ReadonlyMap<string, AtlasEntry>,
  query: string,
  continents: readonly string[] = [],
): AtlasEntry[] {
  const needle = fold(query);
  return [...entries.values()]
    .filter((e) => continents.length === 0 || continents.includes(e.continent))
    .filter((e) => fold(e.name).includes(needle))
    .sort((a, b) => a.name.localeCompare(b.name));
}
