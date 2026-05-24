// /daily request + response schemas. Per F-05.

import { z } from 'zod';
import { CountrySchema } from '../entities/country';

export const DAILY_PATHS = {
  today: '/daily',
} as const;

export const DailyResponseSchema = z.object({
  /** Calendar day this discovery represents (YYYY-MM-DD, UTC). */
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  /** Featured country (full payload — client decides what to surface). */
  country: CountrySchema,
  /** Optional editor-supplied headline. */
  headline: z.string().nullable(),
  /** Always-present preview fact (B-07 schema NOT NULL). */
  previewFact: z.string(),
  /** True iff the calling user has explored this country (false when anonymous). */
  userExplored: z.boolean(),
});
export type DailyResponse = z.infer<typeof DailyResponseSchema>;
