// countries — per 03-ARCHITECTURE.md §3 Countries, with the deltas flagged
// in build-stages/B.md §B-03 doc patches:
//   - `tagline`, `whyVisit`, `etiquetteTip` columns added (wireframe hero +
//     onboarding strings)
//   - `Continent` enum is the 6-value set from @wandolo/shared/enums/continent
//     (Antarctica is in CONTINENTS but excluded from the A10 achievement via
//     TOUCHABLE_CONTINENTS — see open_issues.md OI-16 for the lingering doc
//     drift between 07-GAMIFICATION §4 A10 and 05-FEATURES-V1 §F3)
//
// Integrity at the DB layer (defense in depth — Zod in B-08 is primary):
//   - `code`  is forced uppercase, length 2  (CHECK)
//   - `code3` is forced uppercase, length 3  (CHECK)
//   - `continent` is constrained to CONTINENTS (CHECK, not pgEnum — easier to
//     evolve if the 5-vs-6 question reopens)
// `difficultyLevel` range is NOT enforced at DB layer — it's a tunable game
// param more likely to evolve than join keys; B-08 Zod owns it.

import { sql } from 'drizzle-orm';
import {
  pgTable,
  uuid,
  text,
  integer,
  real,
  boolean,
  timestamp,
  jsonb,
  index,
  check,
} from 'drizzle-orm/pg-core';
import { CONTINENTS } from '@wandolo/shared';
import type {
  Continent,
  CountryFact,
  CultureInfo,
  GalleryImage,
  Currency,
} from '@wandolo/shared';

// Build the `IN (...)` list as a comma-separated SQL fragment. Keeping this
// adjacent to the schema means a change to CONTINENTS in @wandolo/shared shows
// up in the next `db:generate` diff, not at runtime.
const continentList = sql.raw(
  CONTINENTS.map((c) => `'${c.replace(/'/g, "''")}'`).join(', '),
);

export const countries = pgTable(
  'countries',
  {
    id: uuid('id').primaryKey().defaultRandom(),

    // ISO 3166-1 codes. Stored uppercase to match REST Countries API and to
    // give a single canonical form for joins (user_progress.countryCode etc.
    // in later stages).
    code: text('code').notNull().unique(),
    code3: text('code3').notNull().unique(),

    name: text('name').notNull(),
    officialName: text('official_name'),
    tagline: text('tagline'),

    // `$type<Continent>` narrows reads/writes to the 6-value union at the
    // TS layer; the DB CHECK below is the runtime enforcement (defense in
    // depth — Zod in B-08 sits on top).
    continent: text('continent').$type<Continent>().notNull(),
    region: text('region'),
    capital: text('capital'),
    population: integer('population'),
    areaKm2: real('area_km2'),

    flagUrl: text('flag_url'),
    heroImageUrl: text('hero_image_url'),
    mapImageUrl: text('map_image_url'),

    // Rich content — shapes enforced by Zod (B-08) on write. Nullable on
    // first insert; seed pipeline (E-04) fills them in.
    facts: jsonb('facts').$type<CountryFact[]>(),
    culture: jsonb('culture').$type<CultureInfo>(),
    gallery: jsonb('gallery').$type<GalleryImage[]>(),
    whyVisit: jsonb('why_visit').$type<string[]>(),
    etiquetteTip: text('etiquette_tip'),

    languages: jsonb('languages').$type<string[]>(),
    currencies: jsonb('currencies').$type<Currency[]>(),
    timezones: jsonb('timezones').$type<string[]>(),

    difficultyLevel: integer('difficulty_level').notNull().default(1),
    isActive: boolean('is_active').notNull().default(true),

    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => sql`now()`),
  },
  (t) => [
    index('countries_continent_idx').on(t.continent),
    // Partial index: most rows have is_active=true, but the F-04 list query
    // only ever filters `WHERE is_active = true`, so a partial index stays
    // small and keeps writes cheap on the rare deactivation.
    index('countries_is_active_idx')
      .on(t.isActive)
      .where(sql`${t.isActive} = true`),

    check(
      'countries_code_format_chk',
      sql`${t.code} = upper(${t.code}) AND length(${t.code}) = 2`,
    ),
    check(
      'countries_code3_format_chk',
      sql`${t.code3} = upper(${t.code3}) AND length(${t.code3}) = 3`,
    ),
    check(
      'countries_continent_chk',
      sql`${t.continent} IN (${continentList})`,
    ),
  ],
);

export type Country = typeof countries.$inferSelect;
export type NewCountry = typeof countries.$inferInsert;
