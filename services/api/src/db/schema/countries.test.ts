// Integration tests for the `countries` schema.
//
// Hits a real Postgres (DATABASE_URL_TEST → roamer_test). Migrations are
// applied via drizzle's migrator in beforeAll, so the test is self-bootstrapping
// against an empty database.
//
// We don't reuse src/db/client.ts here because it captures DATABASE_URL
// (not DATABASE_URL_TEST) at module load; a dedicated test-scoped client
// keeps the test isolated from app-runtime config.

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { sql as drizzleSql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';
import * as schema from './index.js';
import { countries, type NewCountry } from './countries.js';

const TEST_DB_URL = process.env.DATABASE_URL_TEST;
const skip = !TEST_DB_URL;

// Drizzle wraps PG errors so `.message` reads "Failed query: ..." and the
// real PG details (constraint_name, code) live on `.cause`. Helper drills
// in and lets us assert against the actual violation.
async function expectConstraintViolation(
  promise: Promise<unknown>,
  constraint: string,
): Promise<void> {
  let caught: unknown;
  try {
    await promise;
  } catch (e) {
    caught = e;
  }
  expect(caught, `expected violation of ${constraint}, but query succeeded`).toBeDefined();
  const cause = (caught as { cause?: { constraint_name?: string; code?: string } }).cause;
  expect(cause?.constraint_name).toBe(constraint);
}

let client: ReturnType<typeof postgres>;
let db: ReturnType<typeof drizzle<typeof schema>>;

beforeAll(async () => {
  if (skip) return;
  client = postgres(TEST_DB_URL!, { max: 4, onnotice: () => {} });
  db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: './src/db/migrations' });
});

afterAll(async () => {
  if (skip) return;
  await client.end({ timeout: 5 });
});

beforeEach(async () => {
  if (skip) return;
  await db.execute(drizzleSql`TRUNCATE TABLE countries`);
});

describe.skipIf(skip)('countries schema', () => {
  it('inserts a minimal row and applies defaults', async () => {
    const [row] = await db
      .insert(countries)
      .values({ code: 'NG', code3: 'NGA', name: 'Nigeria', continent: 'Africa' })
      .returning();

    expect(row).toBeDefined();
    expect(row!.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(row!.isActive).toBe(true);
    expect(row!.difficultyLevel).toBe(1);
    expect(row!.createdAt).toBeInstanceOf(Date);
    expect(row!.updatedAt).toBeInstanceOf(Date);
    // Nullable fields default to null, not undefined.
    expect(row!.officialName).toBeNull();
    expect(row!.facts).toBeNull();
    expect(row!.whyVisit).toBeNull();
  });

  it('round-trips a full row with jsonb payloads', async () => {
    const payload: NewCountry = {
      code: 'JP',
      code3: 'JPN',
      name: 'Japan',
      officialName: 'Japan',
      tagline: 'Land of the rising sun',
      continent: 'Asia',
      region: 'Eastern Asia',
      capital: 'Tokyo',
      population: 125_000_000,
      areaKm2: 377_975.5,
      flagUrl: 'https://cdn.example/jp.png',
      heroImageUrl: 'https://cdn.example/jp-hero.jpg',
      mapImageUrl: 'https://cdn.example/jp-map.svg',
      facts: [
        { id: 'f1', title: 'Volcanoes', content: 'Over 100 active.', category: 'geography' as const },
      ],
      culture: {
        cuisine: ['sushi', 'ramen'],
        traditions: ['tea ceremony'],
        music: ['gagaku'],
        landmarks: [{ name: 'Mount Fuji', description: 'Sacred peak', imageUrl: 'https://cdn.example/fuji.jpg' }],
      },
      gallery: [{ url: 'https://cdn.example/g1.jpg', caption: 'Kyoto', credit: 'unsplash' }],
      whyVisit: ['Cherry blossoms', 'Tech culture'],
      etiquetteTip: 'Remove shoes indoors',
      languages: ['Japanese'],
      currencies: [{ code: 'JPY', name: 'Yen', symbol: '¥' }],
      timezones: ['Asia/Tokyo'],
      difficultyLevel: 2,
    };

    const [inserted] = await db.insert(countries).values(payload).returning();
    const fetched = await db.select().from(countries).where(drizzleSql`${countries.code} = 'JP'`);

    expect(fetched).toHaveLength(1);
    const row = fetched[0]!;
    expect(row.id).toBe(inserted!.id);
    expect(row.tagline).toBe('Land of the rising sun');
    expect(row.facts).toEqual(payload.facts);
    expect(row.culture).toEqual(payload.culture);
    expect(row.gallery).toEqual(payload.gallery);
    expect(row.whyVisit).toEqual(payload.whyVisit);
    expect(row.currencies).toEqual(payload.currencies);
    expect(row.difficultyLevel).toBe(2);
  });

  it('rejects duplicate `code` (unique violation)', async () => {
    await db.insert(countries).values({ code: 'FR', code3: 'FRA', name: 'France', continent: 'Europe' });
    await expectConstraintViolation(
      db.insert(countries).values({ code: 'FR', code3: 'FR2', name: 'Other', continent: 'Europe' }),
      'countries_code_unique',
    );
  });

  it('rejects duplicate `code3` (unique violation)', async () => {
    await db.insert(countries).values({ code: 'DE', code3: 'DEU', name: 'Germany', continent: 'Europe' });
    await expectConstraintViolation(
      db.insert(countries).values({ code: 'D2', code3: 'DEU', name: 'Dup', continent: 'Europe' }),
      'countries_code3_unique',
    );
  });

  it('rejects lowercase `code` (CHECK violation)', async () => {
    await expectConstraintViolation(
      db.insert(countries).values({ code: 'us', code3: 'USA', name: 'United States', continent: 'Americas' }),
      'countries_code_format_chk',
    );
  });

  it('rejects wrong-length `code` (CHECK violation)', async () => {
    await expectConstraintViolation(
      db.insert(countries).values({ code: 'USA', code3: 'USA', name: 'X', continent: 'Americas' }),
      'countries_code_format_chk',
    );
  });

  it('rejects lowercase `code3` (CHECK violation)', async () => {
    await expectConstraintViolation(
      db.insert(countries).values({ code: 'BR', code3: 'bra', name: 'Brazil', continent: 'Americas' }),
      'countries_code3_format_chk',
    );
  });

  it('rejects wrong-length `code3` (CHECK violation)', async () => {
    await expectConstraintViolation(
      db.insert(countries).values({ code: 'BR', code3: 'BR', name: 'Brazil', continent: 'Americas' }),
      'countries_code3_format_chk',
    );
  });

  it('rejects unknown continent (CHECK violation)', async () => {
    // Deliberate cast — `continent` is `$type<Continent>` so TS would block
    // the literal at compile time; this test exists to prove the DB CHECK
    // still catches an unknown value if the type system is bypassed.
    await expectConstraintViolation(
      db
        .insert(countries)
        .values({ code: 'XX', code3: 'XXX', name: 'X', continent: 'Atlantis' as never }),
      'countries_continent_chk',
    );
  });

  it('accepts all 6 continents from CONTINENTS', async () => {
    const rows: NewCountry[] = [
      { code: 'NG', code3: 'NGA', name: 'Nigeria', continent: 'Africa' },
      { code: 'JP', code3: 'JPN', name: 'Japan', continent: 'Asia' },
      { code: 'FR', code3: 'FRA', name: 'France', continent: 'Europe' },
      { code: 'US', code3: 'USA', name: 'United States', continent: 'Americas' },
      { code: 'AU', code3: 'AUS', name: 'Australia', continent: 'Oceania' },
      { code: 'AQ', code3: 'ATA', name: 'Antarctica', continent: 'Antarctica' },
    ];
    await db.insert(countries).values(rows);
    const all = await db.select().from(countries);
    expect(all).toHaveLength(6);
  });

  it('updates `updatedAt` on row update via $onUpdate', async () => {
    const [inserted] = await db
      .insert(countries)
      .values({ code: 'IT', code3: 'ITA', name: 'Italy', continent: 'Europe' })
      .returning();

    // Force a measurable time gap; Postgres `now()` returns transaction-start
    // time, so sequential statements within the same ms would otherwise tie.
    await new Promise((r) => setTimeout(r, 10));

    const [updated] = await db
      .update(countries)
      .set({ capital: 'Rome' })
      .where(drizzleSql`${countries.id} = ${inserted!.id}`)
      .returning();

    expect(updated!.updatedAt.getTime()).toBeGreaterThan(inserted!.updatedAt.getTime());
    expect(updated!.createdAt.getTime()).toBe(inserted!.createdAt.getTime());
  });
});
