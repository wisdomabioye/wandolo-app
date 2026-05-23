// Integration tests for `achievements`. Exercises defaults, the 4 CHECKs
// (category / tier / criteria.type / xpReward), and acceptance criterion
// from B.md §B-05 — "sample criteria of all 7 types inserts".

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import { achievements, type NewAchievement } from './achievements.js';
import {
  closeTestDb,
  db,
  expectConstraintViolation,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../../__tests__/db.js';

beforeAll(initTestDb);
afterAll(closeTestDb);
beforeEach(truncateAll);

describe.skipIf(!integrationTestsEnabled)('achievements schema', () => {
  it('inserts a minimal row and applies defaults', async () => {
    const [row] = await db()
      .insert(achievements)
      .values({
        slug: 'first_steps',
        title: 'First Steps',
        description: 'Explore your first country',
        category: 'exploration',
        criteria: { type: 'countries_explored', threshold: 1 },
      })
      .returning();

    expect(row).toBeDefined();
    expect(row!.id).toMatch(/^[0-9a-f-]{36}$/);
    expect(row!.xpReward).toBe(25); // default
    expect(row!.tier).toBe('bronze'); // default
    expect(row!.isSecret).toBe(false);
    expect(row!.sortOrder).toBe(0);
    expect(row!.iconUrl).toBeNull();
    expect(row!.createdAt).toBeInstanceOf(Date);
  });

  it('accepts all 7 criteria types (B.md §B-05 acceptance criterion)', async () => {
    const rows: NewAchievement[] = [
      {
        slug: 'a-countries',
        title: 'A',
        description: 'd',
        category: 'exploration',
        criteria: { type: 'countries_explored', threshold: 5 },
      },
      {
        slug: 'a-challenges',
        title: 'A',
        description: 'd',
        category: 'challenges',
        criteria: { type: 'challenges_completed', threshold: 10 },
      },
      {
        slug: 'a-perfect',
        title: 'A',
        description: 'd',
        category: 'challenges',
        criteria: { type: 'perfect_scores', threshold: 1 },
      },
      {
        slug: 'a-streak',
        title: 'A',
        description: 'd',
        category: 'streaks',
        criteria: { type: 'streak_days', threshold: 7 },
      },
      {
        slug: 'a-continents',
        title: 'A',
        description: 'd',
        category: 'milestones',
        criteria: { type: 'continents_touched', threshold: 5 },
      },
      {
        slug: 'a-continent-complete',
        title: 'A',
        description: 'd',
        category: 'milestones',
        criteria: { type: 'continent_complete', continent: 'Africa' },
      },
      {
        slug: 'a-custom',
        title: 'A',
        description: 'd',
        category: 'social',
        criteria: { type: 'custom', customCheck: 'unlock_via_admin' },
      },
    ];
    await db().insert(achievements).values(rows);

    const all = await db().select().from(achievements);
    expect(all).toHaveLength(7);
  });

  it('rejects duplicate slug (unique violation)', async () => {
    await db().insert(achievements).values({
      slug: 'first_steps',
      title: 'A',
      description: 'd',
      category: 'exploration',
      criteria: { type: 'countries_explored', threshold: 1 },
    });
    await expectConstraintViolation(
      db().insert(achievements).values({
        slug: 'first_steps',
        title: 'Other',
        description: 'd',
        category: 'exploration',
        criteria: { type: 'countries_explored', threshold: 1 },
      }),
      'achievements_slug_unique',
    );
  });

  it('rejects unknown category (CHECK violation)', async () => {
    await expectConstraintViolation(
      db().insert(achievements).values({
        slug: 'bad-cat',
        title: 'A',
        description: 'd',
        category: 'nonsense' as never,
        criteria: { type: 'countries_explored', threshold: 1 },
      }),
      'achievements_category_chk',
    );
  });

  it('rejects unknown tier (CHECK violation)', async () => {
    await expectConstraintViolation(
      db().insert(achievements).values({
        slug: 'bad-tier',
        title: 'A',
        description: 'd',
        category: 'exploration',
        tier: 'mythic' as never,
        criteria: { type: 'countries_explored', threshold: 1 },
      }),
      'achievements_tier_chk',
    );
  });

  it('rejects unknown criteria.type (CHECK violation)', async () => {
    await expectConstraintViolation(
      db().insert(achievements).values({
        slug: 'bad-criteria',
        title: 'A',
        description: 'd',
        category: 'exploration',
        // Cast to bypass discriminated-union typing — we're testing the DB
        // CHECK that catches values TS would otherwise block.
        criteria: { type: 'made_up', threshold: 1 } as never,
      }),
      'achievements_criteria_type_chk',
    );
  });

  it('rejects negative xp_reward (CHECK violation)', async () => {
    await expectConstraintViolation(
      db().insert(achievements).values({
        slug: 'neg-xp',
        title: 'A',
        description: 'd',
        category: 'exploration',
        criteria: { type: 'countries_explored', threshold: 1 },
        xpReward: -1,
      }),
      'achievements_xp_reward_nonneg_chk',
    );
  });

  it('allows xp_reward = 0 (boundary)', async () => {
    const [row] = await db()
      .insert(achievements)
      .values({
        slug: 'zero-xp',
        title: 'A',
        description: 'd',
        category: 'exploration',
        criteria: { type: 'countries_explored', threshold: 1 },
        xpReward: 0,
      })
      .returning();
    expect(row!.xpReward).toBe(0);
  });

  it('category index: query filters return the right rows', async () => {
    await db()
      .insert(achievements)
      .values([
        {
          slug: 'e1',
          title: 'E1',
          description: 'd',
          category: 'exploration',
          criteria: { type: 'countries_explored', threshold: 1 },
        },
        {
          slug: 'e2',
          title: 'E2',
          description: 'd',
          category: 'exploration',
          criteria: { type: 'countries_explored', threshold: 5 },
        },
        {
          slug: 's1',
          title: 'S1',
          description: 'd',
          category: 'streaks',
          criteria: { type: 'streak_days', threshold: 3 },
        },
      ]);

    const exploration = await db()
      .select()
      .from(achievements)
      .where(eq(achievements.category, 'exploration'));
    expect(exploration).toHaveLength(2);
  });
});
