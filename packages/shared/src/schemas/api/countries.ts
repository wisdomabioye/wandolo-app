// /countries request + response schemas. Per F-02 + F-03.

import { z } from 'zod';
import { CONTINENTS, normalizeContinents } from '../../enums/continent';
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
  /**
   * Multi-select continent filter (F-12). Accepts a single value
   * (`?continent=Africa`) OR repeated keys (`?continent=Africa&continent=Asia`).
   * Empty/absent → no filter; values are validated against the enum, deduped,
   * and sorted into canonical order so the filter is order-stable everywhere.
   */
  continent: z
    .preprocess((v: unknown) => {
      if (v === undefined || v === null || v === '') return undefined;
      const arr: unknown[] = Array.isArray(v) ? v : [v];
      const filtered = arr.filter((s) => s !== '');
      return filtered.length > 0 ? filtered : undefined;
    }, z.array(z.enum(CONTINENTS)).transform(normalizeContinents).optional()),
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
