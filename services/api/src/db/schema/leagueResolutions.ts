// league_resolutions — one row per ISO-week that has been resolved (promotions
// applied). The in-process scheduler checks this for catch-up ("has the closed
// week been resolved yet?") and skips weeks already done. `resolveWeek` is
// idempotent, so concurrent ticks/instances are harmless and a crash mid-resolve
// just retries on the next tick (the marker is written only after success).

import { pgTable, text, timestamp } from 'drizzle-orm/pg-core';

export const leagueResolutions = pgTable('league_resolutions', {
  /** ISO year-week that was resolved, e.g. `2026-W22`. */
  weekId: text('week_id').primaryKey(),
  resolvedAt: timestamp('resolved_at', { withTimezone: true }).notNull().defaultNow(),
});

export type LeagueResolution = typeof leagueResolutions.$inferSelect;
export type NewLeagueResolution = typeof leagueResolutions.$inferInsert;
