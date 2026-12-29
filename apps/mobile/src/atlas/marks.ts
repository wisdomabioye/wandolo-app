// Highlighting a set of countries on the globe.

import type { CountryMark } from './types';

/** Every code in the set, marked alike. */
export const markAll = (
  codes: readonly string[],
  mark: CountryMark,
): Record<string, CountryMark> => Object.fromEntries(codes.map((code) => [code, mark]));
