// What the player's progress says about each country on the globe.

import {
  countryMastery,
  isCountryLearned,
  isCountryTrained,
  type Catalog,
  type ProgressState,
} from '@wandolo/shared';
import type { CountryState } from './types';

/** Share of a country's questions answered right to count as mastered. */
const MASTERED_PERCENT = 80;

export function countryStates(catalog: Catalog, progress: ProgressState): Record<string, CountryState> {
  const states: Record<string, CountryState> = {};
  const set = (code: string, mastered: boolean, seen: boolean) => {
    if (mastered) states[code] = 'mastered';
    else if (seen) states[code] ??= 'seen';
  };
  // Every country can be learned in the trainer; those with a story can also be
  // mastered through their questions.
  for (const { code } of catalog.atlas) {
    set(code, isCountryLearned(progress, code), isCountryTrained(progress, code));
  }
  for (const { id, code } of catalog.countries) {
    const mastered = countryMastery(catalog, progress, id).percent >= MASTERED_PERCENT;
    set(code, mastered, Boolean(progress.countries[code]));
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
