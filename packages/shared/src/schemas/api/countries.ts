// /countries request + response schemas. Per F-02 + F-03.

import { z } from 'zod';
import { CONTINENTS } from '../../enums/continent';
import { CountrySchema } from '../entities/country';
import { UserProgressSchema } from '../entities/userProgress';
import { PaginatedListSchema, PaginationQuerySchema } from './pagination';

export const COUNTRIES_PATHS = {
  list: '/countries',
  /** Fastify route — :id is a uuid OR an ISO code; route handler resolves both. */
  detail: '/countries/:id',
} as const;

// ─── GET /countries (F-02) ─────────────────────────────────────────────────

export const CountriesListQuerySchema = PaginationQuerySchema.extend({
  continent: z.enum(CONTINENTS).optional(),
  /** Min 1 char so empty `?search=` is rejected. */
  search: z.string().min(1).max(64).optional(),
});
export type CountriesListQuery = z.infer<typeof CountriesListQuerySchema>;

export const CountriesListResponseSchema = PaginatedListSchema(CountrySchema);
export type CountriesListResponse = z.infer<typeof CountriesListResponseSchema>;

// ─── GET /countries/:id (F-03) ─────────────────────────────────────────────

export const CountryDetailResponseSchema = z.object({
  country: CountrySchema,
  /** Authenticated calls include the caller's progress for this country. */
  userProgress: UserProgressSchema.nullable(),
});
export type CountryDetailResponse = z.infer<typeof CountryDetailResponseSchema>;
