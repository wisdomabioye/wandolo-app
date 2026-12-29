// How much of the world a set of countries covers.

import { clearLeader, type AtlasEntry } from '@wandolo/shared';

export interface WorldShare {
  countries: number;
  percent: number;
  continents: number;
  /** The continent with more of them than any other. */
  topContinent: AtlasEntry['continent'] | null;
}

export function worldShare(
  codes: readonly string[],
  entries: ReadonlyMap<string, AtlasEntry>,
): WorldShare {
  const perContinent = new Map<AtlasEntry['continent'], number>();
  let countries = 0;
  for (const code of codes) {
    const continent = entries.get(code)?.continent;
    if (!continent) continue;
    countries += 1;
    perContinent.set(continent, (perContinent.get(continent) ?? 0) + 1);
  }
  return {
    countries,
    percent: entries.size === 0 ? 0 : Math.round((countries / entries.size) * 100),
    continents: perContinent.size,
    topContinent: clearLeader(perContinent),
  };
}
