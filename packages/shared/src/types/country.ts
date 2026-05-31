// JSON shapes stored on `countries` table jsonb columns.
// Per 03-ARCHITECTURE.md §3 Countries + build-stages/B.md §B-03.
//
// Drizzle uses these via `.$type<...>()` for write-side typing; Zod schemas
// in B-08 enforce them at the API boundary.

import type { FactCategory } from '../enums/fact-category';

export interface CountryFact {
  id: string;
  title: string;
  content: string;
  category: FactCategory;
  /** Optional illustrative image — kept in lockstep with CountryFactSchema. */
  imageUrl?: string;
}

export interface Landmark {
  name: string;
  description: string;
  imageUrl: string;
}

export interface CultureInfo {
  cuisine: string[];
  traditions: string[];
  music: string[];
  landmarks: Landmark[];
}

export interface GalleryImage {
  url: string;
  caption: string;
  credit: string;
}

export interface Currency {
  code: string;
  name: string;
  symbol: string;
}
