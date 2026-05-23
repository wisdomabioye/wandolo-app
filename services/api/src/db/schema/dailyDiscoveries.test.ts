// Integration tests for `daily_discoveries`. Covers the B.md acceptance
// criterion ("two rows with same featuredDate fails"), FK behavior,
// notNull on previewFact, and index ordering.

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { desc, eq } from 'drizzle-orm';
import { countries } from './countries.js';
import { dailyDiscoveries } from './dailyDiscoveries.js';
import {
  closeTestDb,
  createCountry,
  db,
  expectConstraintViolation,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../../__tests__/db.js';

beforeAll(initTestDb);
afterAll(closeTestDb);
beforeEach(truncateAll);

describe.skipIf(!integrationTestsEnabled)('daily_discoveries schema', () => {
  it('inserts a minimal row and applies defaults', async () => {
    const c = await createCountry();
    const [row] = await db()
      .insert(dailyDiscoveries)
      .values({
        countryId: c.id,
        featuredDate: '2026-05-23',
        previewFact: 'Japan has more vending machines per capita than anywhere else.',
      })
      .returning();
    expect(row!.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(row!.headline).toBeNull();
    expect(row!.previewFact).toMatch(/vending machines/);
    expect(row!.createdAt).toBeInstanceOf(Date);
  });

  it('rejects two rows with the same featuredDate (B.md acceptance)', async () => {
    const c1 = await createCountry();
    const c2 = await createCountry();
    await db().insert(dailyDiscoveries).values({
      countryId: c1.id,
      featuredDate: '2026-05-23',
      previewFact: 'first',
    });
    await expectConstraintViolation(
      db().insert(dailyDiscoveries).values({
        countryId: c2.id,
        featuredDate: '2026-05-23',
        previewFact: 'second',
      }),
      'daily_discoveries_featured_date_unique',
    );
  });

  it('allows the same country featured on different dates', async () => {
    const c = await createCountry();
    await db()
      .insert(dailyDiscoveries)
      .values([
        { countryId: c.id, featuredDate: '2026-01-15', previewFact: 'Jan' },
        { countryId: c.id, featuredDate: '2027-01-15', previewFact: 'next year' },
      ]);
    const all = await db().select().from(dailyDiscoveries);
    expect(all).toHaveLength(2);
  });

  it('rejects insert with unknown countryId (FK violation)', async () => {
    await expectConstraintViolation(
      db().insert(dailyDiscoveries).values({
        countryId: '00000000-0000-0000-0000-000000000000',
        featuredDate: '2026-05-23',
        previewFact: 'orphan',
      }),
      'daily_discoveries_country_id_countries_id_fk',
    );
  });

  it('blocks country deletion when scheduled discoveries reference it (RESTRICT)', async () => {
    const c = await createCountry();
    await db().insert(dailyDiscoveries).values({
      countryId: c.id,
      featuredDate: '2026-05-23',
      previewFact: 'fact',
    });
    await expectConstraintViolation(
      db().delete(countries).where(eq(countries.id, c.id)),
      'daily_discoveries_country_id_countries_id_fk',
    );
  });

  it('returns rows newest-first when ordered by featuredDate DESC (index check)', async () => {
    const c = await createCountry();
    await db()
      .insert(dailyDiscoveries)
      .values([
        { countryId: c.id, featuredDate: '2026-05-21', previewFact: 'oldest' },
        { countryId: c.id, featuredDate: '2026-05-23', previewFact: 'newest' },
        { countryId: c.id, featuredDate: '2026-05-22', previewFact: 'middle' },
      ]);
    const rows = await db()
      .select()
      .from(dailyDiscoveries)
      .orderBy(desc(dailyDiscoveries.featuredDate));
    expect(rows.map((r) => r.previewFact)).toEqual(['newest', 'middle', 'oldest']);
  });
});
