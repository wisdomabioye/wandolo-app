// /paths endpoints. Per L-01.

import { z } from 'zod';
import { CONTINENTS } from '../../enums/continent';
import { LearningPathSchema } from '../entities/learningPath';
import { MAX_STARS } from '../../xp/stars';

export const PATHS_PATHS = {
  list: '/paths',
  detail: '/paths/:id',
} as const;

export const PathWithProgressSchema = LearningPathSchema.extend({
  /** 0..100 — share of `countryIds[]` the user has marked completed. */
  progress: z.number().int().min(0).max(100),
  /** True iff the user has explored AND completed every country in the path. */
  completed: z.boolean(),
  /** True iff the path is gated to premium users AND the caller isn't premium. */
  locked: z.boolean(),
  /** Sum of best challenge stars across the path's countries (node map total). */
  starsEarned: z.number().int().min(0),
  /** Max achievable: countries × MAX_STARS. */
  starsPossible: z.number().int().min(0),
});
export type PathWithProgress = z.infer<typeof PathWithProgressSchema>;

export const PathsListResponseSchema = z.object({
  items: z.array(PathWithProgressSchema),
});
export type PathsListResponse = z.infer<typeof PathsListResponseSchema>;

/** Per-country overlay for the path-detail view. */
export const PathCountrySchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  continent: z.enum(CONTINENTS),
  flagUrl: z.string().nullable(),
  heroImageUrl: z.string().nullable(),
  /** True iff the user has any user_progress row. */
  explored: z.boolean(),
  /** True iff `user_progress.completed = true` (all three tabs viewed). */
  completed: z.boolean(),
  /** Best challenge stars earned for this country (0–3) — drives the node map. */
  stars: z.number().int().min(0).max(MAX_STARS),
});
export type PathCountry = z.infer<typeof PathCountrySchema>;

export const PathDetailResponseSchema = z.object({
  path: PathWithProgressSchema,
  countries: z.array(PathCountrySchema),
});
export type PathDetailResponse = z.infer<typeof PathDetailResponseSchema>;
