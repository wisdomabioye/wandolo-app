// Per 07-GAMIFICATION.md §4 A10 — exactly 6 continents (Antarctica excluded).
export const CONTINENTS = [
  'Africa',
  'Asia',
  'Europe',
  'Americas',
  'Oceania',
  'Antarctica',
] as const;

export type Continent = (typeof CONTINENTS)[number];

// "Touchable" continents for the A10 achievement — does not include Antarctica.
export const TOUCHABLE_CONTINENTS = [
  'Africa',
  'Asia',
  'Europe',
  'Americas',
  'Oceania',
] as const satisfies readonly Continent[];

export type TouchableContinent = (typeof TOUCHABLE_CONTINENTS)[number];
