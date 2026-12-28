// What the player's progress says about each country on the globe.

import { countryMastery, type Catalog, type ProgressState } from '@wandolo/shared';
import type { CountryState } from './types';

/** Share of a country's questions answered right to count as mastered. */
const MASTERED_PERCENT = 80;

export function countryStates(catalog: Catalog, progress: ProgressState): Record<string, CountryState> {
  const states: Record<string, CountryState> = {};
  for (const country of catalog.countries) {
    const mastered = countryMastery(catalog, progress, country.id).percent >= MASTERED_PERCENT;
    if (mastered) states[country.code] = 'mastered';
    else if (progress.countries[country.code]) states[country.code] = 'seen';
  }
  return states;
}

/** Made-up progress for the design preview, so all three looks are visible. */
export function sampleStates(codes: readonly string[]): Record<string, CountryState> {
  return Object.fromEntries(
    codes.flatMap((code, i): [string, CountryState][] =>
      i % 3 === 0 ? [[code, 'mastered']] : i % 3 === 1 ? [[code, 'seen']] : [],
    ),
  );
}
