// Per 03-ARCHITECTURE.md §3 Countries.facts[].category
export const FACT_CATEGORIES = [
  'geography',
  'history',
  'culture',
  'nature',
  'economy',
  'trivia',
] as const;

export type FactCategory = (typeof FACT_CATEGORIES)[number];
