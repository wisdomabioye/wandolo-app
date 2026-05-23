// DailyDiscovery Zod schemas — mirrors
// services/api/src/db/schema/dailyDiscoveries.ts.
//
// `featuredDate` is a Postgres `date` column. Drizzle's default postgres-js
// mode returns it as a `YYYY-MM-DD` string (NOT a Date object). Locked here
// with `z.string().date()`. If we ever flip Drizzle's column to
// `date(..., { mode: 'date' })`, this and the drift test will fail loudly.

import { z } from 'zod';

export const DailyDiscoverySchema = z.object({
  id: z.string().uuid(),
  countryId: z.string().uuid(),
  featuredDate: z.string().date(),
  headline: z.string().nullable(),
  previewFact: z.string(),
  createdAt: z.date(),
});

export type DailyDiscovery = z.infer<typeof DailyDiscoverySchema>;

export const NewDailyDiscoverySchema = z.object({
  id: z.string().uuid().optional(),
  countryId: z.string().uuid(),
  featuredDate: z.string().date(),
  headline: z.string().nullish(),
  previewFact: z.string(),
  createdAt: z.date().optional(),
});

export type NewDailyDiscovery = z.infer<typeof NewDailyDiscoverySchema>;
