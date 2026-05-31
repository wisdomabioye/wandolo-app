// Country Zod schemas — mirrors services/api/src/db/schema/countries.ts.
// Stricter than DB on a few fields where the design says "Zod owns it":
//   - `code` / `code3` alpha-only uppercase regex (DB CHECK only enforces
//     length + uppercase, allowing digits)
//   - `difficultyLevel` range 1-3 (DB has no CHECK, per B-03 design)
//
// jsonb shape schemas live alongside the row schemas so the contract is
// readable in one place. Mirrors the type aliases in @wandolo/shared/types/country.

import { z } from 'zod';
import { CONTINENTS } from '../../enums/continent';
import { FACT_CATEGORIES } from '../../enums/fact-category';

// ─── jsonb sub-schemas ──────────────────────────────────────────────────────

export const CountryFactSchema = z.object({
  id: z.string(),
  title: z.string(),
  content: z.string(),
  category: z.enum(FACT_CATEGORIES),
  /** Optional illustrative image. Use it ONLY where a specific image amplifies
   *  the fact (a Benin Bronze, a landmark) — never as generic filler. Same
   *  string shape as gallery/landmark image URLs. */
  imageUrl: z.string().optional(),
});

export const LandmarkSchema = z.object({
  name: z.string(),
  description: z.string(),
  imageUrl: z.string(),
});

export const CultureInfoSchema = z.object({
  cuisine: z.array(z.string()),
  traditions: z.array(z.string()),
  music: z.array(z.string()),
  landmarks: z.array(LandmarkSchema),
});

export const GalleryImageSchema = z.object({
  url: z.string(),
  caption: z.string(),
  credit: z.string(),
});

export const CurrencySchema = z.object({
  code: z.string(),
  name: z.string(),
  symbol: z.string(),
});

// ─── row schemas ────────────────────────────────────────────────────────────

export const CountrySchema = z.object({
  id: z.string().uuid(),
  code: z.string().regex(/^[A-Z]{2}$/),
  code3: z.string().regex(/^[A-Z]{3}$/),
  name: z.string(),
  officialName: z.string().nullable(),
  tagline: z.string().nullable(),
  continent: z.enum(CONTINENTS),
  region: z.string().nullable(),
  capital: z.string().nullable(),
  population: z.number().int().nullable(),
  areaKm2: z.number().nullable(),
  flagUrl: z.string().nullable(),
  heroImageUrl: z.string().nullable(),
  mapImageUrl: z.string().nullable(),
  facts: z.array(CountryFactSchema).nullable(),
  culture: CultureInfoSchema.nullable(),
  gallery: z.array(GalleryImageSchema).nullable(),
  whyVisit: z.array(z.string()).nullable(),
  etiquetteTip: z.string().nullable(),
  languages: z.array(z.string()).nullable(),
  currencies: z.array(CurrencySchema).nullable(),
  timezones: z.array(z.string()).nullable(),
  difficultyLevel: z.number().int().min(1).max(3),
  isActive: z.boolean(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export type Country = z.infer<typeof CountrySchema>;

export const NewCountrySchema = z.object({
  id: z.string().uuid().optional(),
  code: z.string().regex(/^[A-Z]{2}$/),
  code3: z.string().regex(/^[A-Z]{3}$/),
  name: z.string(),
  officialName: z.string().nullish(),
  tagline: z.string().nullish(),
  continent: z.enum(CONTINENTS),
  region: z.string().nullish(),
  capital: z.string().nullish(),
  population: z.number().int().nullish(),
  areaKm2: z.number().nullish(),
  flagUrl: z.string().nullish(),
  heroImageUrl: z.string().nullish(),
  mapImageUrl: z.string().nullish(),
  facts: z.array(CountryFactSchema).nullish(),
  culture: CultureInfoSchema.nullish(),
  gallery: z.array(GalleryImageSchema).nullish(),
  whyVisit: z.array(z.string()).nullish(),
  etiquetteTip: z.string().nullish(),
  languages: z.array(z.string()).nullish(),
  currencies: z.array(CurrencySchema).nullish(),
  timezones: z.array(z.string()).nullish(),
  difficultyLevel: z.number().int().min(1).max(3).optional(),
  isActive: z.boolean().optional(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});

export type NewCountry = z.infer<typeof NewCountrySchema>;
