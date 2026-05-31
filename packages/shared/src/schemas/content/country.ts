// E-01 — country authoring contract. What a content YAML file MUST contain
// before it can seed. Stricter than the DB/`NewCountrySchema`: DB-generated
// fields (id, isActive, timestamps) are excluded, and the editorial content
// is REQUIRED with the §F3 + 07-GAM minimums (so a half-authored country fails
// `content:validate` instead of seeding an empty profile).
//
// Sub-schemas (facts/landmarks/gallery/currency) are reused from the entity
// schema so the authoring shape can't drift from the row shape.

import { z } from 'zod';
import { CONTINENTS } from '../../enums/continent';
import {
  CountryFactSchema,
  CurrencySchema,
  GalleryImageSchema,
  LandmarkSchema,
} from '../entities/country';

/** §F3 + 07-GAM content minimums — named so the rules are self-documenting. */
export const CONTENT_MINIMUMS = {
  facts: 4,
  cuisine: 2,
  landmarks: 2,
  traditions: 2,
  music: 2,
  gallery: 9,
  whyVisitMin: 2,
  whyVisitMax: 3,
} as const;

/** Culture block with each list meeting its minimum. */
export const CultureContentSchema = z.object({
  cuisine: z.array(z.string().min(1)).min(CONTENT_MINIMUMS.cuisine),
  traditions: z.array(z.string().min(1)).min(CONTENT_MINIMUMS.traditions),
  music: z.array(z.string().min(1)).min(CONTENT_MINIMUMS.music),
  landmarks: z.array(LandmarkSchema).min(CONTENT_MINIMUMS.landmarks),
});
export type CultureContent = z.infer<typeof CultureContentSchema>;

export const CountryContentSchema = z
  .object({
    code: z.string().regex(/^[A-Z]{2}$/),
    code3: z.string().regex(/^[A-Z]{3}$/),
    name: z.string().min(1),
    officialName: z.string().min(1),
    tagline: z.string().min(1),
    continent: z.enum(CONTINENTS),
    region: z.string().min(1),
    capital: z.string().min(1),
    population: z.number().int().positive(),
    areaKm2: z.number().positive(),
    /** Full external URL (flagcdn) — not an R2 object. */
    flagUrl: z.string().url(),
    /** R2 object key (e.g. `countries/ng/hero.jpg`), resolved against
     *  `R2_PUBLIC_URL` at seed time. The CDN domain lives in env, not content. */
    heroImageUrl: z.string().min(1),
    /** Optional R2 object key — static map render is a nice-to-have, not a
     *  launch blocker. */
    mapImageUrl: z.string().min(1).nullish(),
    facts: z.array(CountryFactSchema).min(CONTENT_MINIMUMS.facts),
    culture: CultureContentSchema,
    gallery: z.array(GalleryImageSchema).length(CONTENT_MINIMUMS.gallery),
    whyVisit: z
      .array(z.string().min(1))
      .min(CONTENT_MINIMUMS.whyVisitMin)
      .max(CONTENT_MINIMUMS.whyVisitMax),
    etiquetteTip: z.string().min(1),
    languages: z.array(z.string().min(1)).min(1),
    currencies: z.array(CurrencySchema).min(1),
    timezones: z.array(z.string().min(1)).min(1),
    difficultyLevel: z.number().int().min(1).max(3),
  })
  .strict();
export type CountryContent = z.infer<typeof CountryContentSchema>;
