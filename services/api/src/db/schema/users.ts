// users — per 03-ARCHITECTURE.md §3 Users, with the provider-neutral rename
// (`firebaseUid` → `authProviderUid`) flagged in build-stages/B.md doc patches.
//
// Fields beyond the original spec, justified by downstream stages:
//   - `perfectScoresCount`        I-06 fast achievement-A7 check
//   - `continentsTouched` jsonb   I-06 fast achievement-A10 check
//   - `locale`                    F-05 daily push bucketing
//   - `tz`                        T-05 streak-reminder local-time bucketing
//   - `deletedAt`                 F-13 / Q-07 soft-delete (GDPR retention)

import { sql } from 'drizzle-orm';
import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),

    // Provider-neutral identity (Q-6 still open). The provider slug (`google`,
    // `apple`, `anonymous`, etc.) is recorded so re-issued tokens or
    // anonymous→permanent linking (C-08) keep history clear.
    authProviderUid: text('auth_provider_uid').notNull(),
    authProvider: text('auth_provider').notNull().default('anonymous'),

    email: text('email'),
    // Stable, URL-safe handle (e.g. `geomaster`). Nullable in V1 — populated
    // on first friend-link (V-01) or share (V-08). `displayName` stays as the
    // mutable, non-unique label shown next to avatars.
    username: text('username'),
    displayName: text('display_name'),
    avatarUrl: text('avatar_url'),

    // Progression
    xpTotal: integer('xp_total').notNull().default(0),
    level: integer('level').notNull().default(1),
    streakDays: integer('streak_days').notNull().default(0),
    streakLastDate: timestamp('streak_last_date', { withTimezone: true }),

    // Premium
    isPremium: boolean('is_premium').notNull().default(false),
    premiumExpiresAt: timestamp('premium_expires_at', { withTimezone: true }),

    // Denormalized counters for fast achievement checks (I-06).
    countriesExploredCount: integer('countries_explored_count').notNull().default(0),
    challengesCompletedCount: integer('challenges_completed_count').notNull().default(0),
    perfectScoresCount: integer('perfect_scores_count').notNull().default(0),
    continentsTouched: jsonb('continents_touched')
      .$type<string[]>()
      .notNull()
      .default([]),

    // Locale + tz for daily push bucketing (T-05) and content localization
    // (deferred to Z-16 but column lands here).
    locale: text('locale').notNull().default('en'),
    tz: text('tz').notNull().default('UTC'),

    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    // `$onUpdate` makes Drizzle stamp this on every `.update()` call. App code
    // is the only writer, so we don't need a Postgres trigger.
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => sql`now()`),
    // Soft-delete (Q-07). Reads via `db.select().from(users).where(isNull(users.deletedAt))`
    // — wrap that in a `usersAlive()` helper added when F-13/Q-07 land.
    deletedAt: timestamp('deleted_at', { withTimezone: true }),
  },
  (t) => [
    // Same `auth_provider_uid` can't appear twice for the same provider but
    // could repeat across providers (e.g. same email signed in via Google AND
    // Apple is two distinct rows). C-08 link flow merges them.
    uniqueIndex('users_provider_uid_uniq').on(t.authProvider, t.authProviderUid),
    // Username is globally unique among LIVE accounts. The partial predicate lets
    // unlimited rows keep a NULL username, and — crucially — excludes soft-deleted
    // rows so a deleted account stops squatting its handle: the name stays on the
    // row for audit/retention, but another user can re-claim it (and it's already
    // undiscoverable via friend search, which filters `deletedAt`). Case-insensitive
    // uniqueness is upheld by `UsernameSchema` lowercasing every value before write.
    uniqueIndex('users_username_uniq')
      .on(t.username)
      .where(sql`${t.username} IS NOT NULL AND ${t.deletedAt} IS NULL`),
    // No xp_total index: leaderboard reads are served from Redis (J-01).
    // Removing it enables HOT updates on the hottest-written column.
    index('users_streak_last_date_idx').on(t.streakLastDate),
  ],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
