// daily_discoveries — per 03-ARCHITECTURE.md §3 + build-stages/B.md §B-07.
// Catalog/curation table; ~1 row per day × ~5 year lifespan ≈ 1800 rows max.
//
// `featuredDate` is a real `date` (timezone-less calendar day). The server
// picks "today's discovery" by server-day; all users globally see the same
// card on a given calendar day. Per-timezone "today" would be an app-layer
// concern, not a schema one.
//
// `previewFact` is notNull per the B-07 doc patch: F-05 card cannot render
// without it. Schema enforces the contract so admins can't accidentally
// publish a card with no fact.
//
// FK on countryId is RESTRICT — admin can't delete a country that's still
// scheduled as a featured discovery without manually clearing the schedule.
//
// No DB CHECKs beyond what types already enforce — `date` can't go invalid
// and the unique on featuredDate is the acceptance criterion.

import {
  pgTable,
  uuid,
  text,
  date,
  timestamp,
  index,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { countries } from './countries.js';

export const dailyDiscoveries = pgTable(
  'daily_discoveries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    countryId: uuid('country_id')
      .notNull()
      .references(() => countries.id, { onDelete: 'restrict' }),
    featuredDate: date('featured_date').notNull().unique(),
    headline: text('headline'),
    previewFact: text('preview_fact').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    index('daily_discoveries_featured_date_idx').on(
      sql`${t.featuredDate} DESC`,
    ),
  ],
);

export type DailyDiscovery = typeof dailyDiscoveries.$inferSelect;
export type NewDailyDiscovery = typeof dailyDiscoveries.$inferInsert;
