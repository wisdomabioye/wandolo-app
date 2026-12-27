import { z } from 'zod';
import { CONTINENTS } from '../../enums/continent';

// ─── jsonb sub-schemas ──────────────────────────────────────────────────────

export const CountryFactSchema = z.object({
  id: z.string(),
  title: z.string(),
  content: z.string(),
  /** A slug from the catalog's taxonomy. */
  topic: z.string(),
  tags: z.array(z.string()).optional(),
  source: z.string().optional(),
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
  coordinates: z.object({ lat: z.number(), lng: z.number() }).optional(),
  /** ISO codes of countries sharing a land border. */
  neighbours: z.array(z.string()).optional(),
  isActive: z.boolean(),
  createdAt: z.date(),
  updatedAt: z.date(),
});

export type Country = z.infer<typeof CountrySchema>;
