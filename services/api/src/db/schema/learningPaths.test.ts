// Integration tests for `learning_paths`. Exercises all CHECKs, defaults,
// slug uniqueness, the acceptance criterion ("10-element countryIds JSON
// accepted"), and the partial index correctness.

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { learningPaths } from './learningPaths.js';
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

describe.skipIf(!integrationTestsEnabled)('learning_paths schema', () => {
  it('inserts a minimal row and applies defaults', async () => {
    const c = await createCountry();
    const [row] = await db()
      .insert(learningPaths)
      .values({
        slug: 'asia-101',
        title: 'Asia 101',
        description: 'An intro path',
        countryIds: [c.id],
      })
      .returning();

    expect(row!.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(row!.difficulty).toBe('beginner');
    expect(row!.isPremium).toBe(false);
    expect(row!.isActive).toBe(true);
    expect(row!.sortOrder).toBe(0);
    expect(row!.estimatedMinutes).toBeNull();
    expect(row!.coverImageUrl).toBeNull();
    expect(row!.createdAt).toBeInstanceOf(Date);
  });

  it('accepts a 10-element countryIds array (B.md acceptance)', async () => {
    // Create 10 distinct countries — we only have 26 codes in the fixture,
    // so 10 is comfortably within bounds.
    const ids: string[] = [];
    for (let i = 0; i < 10; i++) {
      const c = await createCountry();
      ids.push(c.id);
    }
    const [row] = await db()
      .insert(learningPaths)
      .values({
        slug: 'big-path',
        title: 'Big Path',
        description: 'Ten countries',
        countryIds: ids,
      })
      .returning();
    expect(row!.countryIds).toHaveLength(10);
    expect(row!.countryIds).toEqual(ids); // order preserved
  });

  it('rejects duplicate slug', async () => {
    const c = await createCountry();
    await db().insert(learningPaths).values({
      slug: 'dup',
      title: 'A',
      description: 'd',
      countryIds: [c.id],
    });
    await expectConstraintViolation(
      db().insert(learningPaths).values({
        slug: 'dup',
        title: 'B',
        description: 'd',
        countryIds: [c.id],
      }),
      'learning_paths_slug_unique',
    );
  });

  it('rejects empty countryIds (CHECK)', async () => {
    await expectConstraintViolation(
      db().insert(learningPaths).values({
        slug: 'empty',
        title: 'A',
        description: 'd',
        countryIds: [],
      }),
      'learning_paths_country_ids_min_chk',
    );
  });

  it('rejects unknown difficulty (CHECK)', async () => {
    const c = await createCountry();
    await expectConstraintViolation(
      db().insert(learningPaths).values({
        slug: 'bad-diff',
        title: 'A',
        description: 'd',
        countryIds: [c.id],
        difficulty: 'expert' as never,
      }),
      'learning_paths_difficulty_chk',
    );
  });

  it('accepts all 3 difficulties', async () => {
    const c = await createCountry();
    await db()
      .insert(learningPaths)
      .values([
        { slug: 'p-beg', title: 'A', description: 'd', countryIds: [c.id], difficulty: 'beginner' },
        { slug: 'p-int', title: 'A', description: 'd', countryIds: [c.id], difficulty: 'intermediate' },
        { slug: 'p-adv', title: 'A', description: 'd', countryIds: [c.id], difficulty: 'advanced' },
      ]);
    const all = await db().select().from(learningPaths);
    expect(all).toHaveLength(3);
  });

  it('rejects negative estimatedMinutes (CHECK)', async () => {
    const c = await createCountry();
    await expectConstraintViolation(
      db().insert(learningPaths).values({
        slug: 'neg-min',
        title: 'A',
        description: 'd',
        countryIds: [c.id],
        estimatedMinutes: -1,
      }),
      'learning_paths_estimated_minutes_nonneg_chk',
    );
  });

  it('allows estimatedMinutes = 0 (boundary, placeholder paths)', async () => {
    const c = await createCountry();
    const [row] = await db()
      .insert(learningPaths)
      .values({
        slug: 'zero-min',
        title: 'A',
        description: 'd',
        countryIds: [c.id],
        estimatedMinutes: 0,
      })
      .returning();
    expect(row!.estimatedMinutes).toBe(0);
  });

  it('partial active-sort index: query returns rows in sortOrder for active only', async () => {
    const c = await createCountry();
    await db()
      .insert(learningPaths)
      .values([
        { slug: 'p1', title: 'P1', description: 'd', countryIds: [c.id], sortOrder: 2 },
        { slug: 'p2', title: 'P2', description: 'd', countryIds: [c.id], sortOrder: 1, isActive: false },
        { slug: 'p3', title: 'P3', description: 'd', countryIds: [c.id], sortOrder: 3 },
      ]);

    const active = await db()
      .select()
      .from(learningPaths)
      .where(eq(learningPaths.isActive, true))
      .orderBy(learningPaths.sortOrder);

    expect(active).toHaveLength(2);
    expect(active.map((p) => p.slug)).toEqual(['p1', 'p3']);
  });
});
