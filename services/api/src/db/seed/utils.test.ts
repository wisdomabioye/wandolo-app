// Integration tests for seed upsert primitives. Hits real Postgres via the
// shared test bootstrap. Each test exercises: insert path, no-op path,
// update path, error paths.

import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import {
  closeTestDb,
  createCountry,
  db,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../../__tests__/db.js';
import { countries } from '../schema/countries.js';
import { achievements } from '../schema/achievements.js';
import { challengeQuestions } from '../schema/challengeQuestions.js';
import { learningPaths } from '../schema/learningPaths.js';
import { dailyDiscoveries } from '../schema/dailyDiscoveries.js';
import {
  formatSummary,
  resolveCountryId,
  resolveCountryIds,
  runUpserts,
  upsertAchievement,
  upsertChallengeQuestion,
  upsertCountry,
  upsertDailyDiscovery,
  upsertLearningPath,
} from './utils.js';

beforeAll(initTestDb);
afterAll(closeTestDb);
beforeEach(truncateAll);

describe.skipIf(!integrationTestsEnabled)('upsertCountry', () => {
  it('inserts a new country', async () => {
    const result = await upsertCountry(db(), {
      code: 'NG',
      code3: 'NGA',
      name: 'Nigeria',
      continent: 'Africa',
    });
    expect(result).toBe('inserted');
    const rows = await db().select().from(countries).where(eq(countries.code, 'NG'));
    expect(rows).toHaveLength(1);
  });

  it('returns "unchanged" on re-upsert with identical input', async () => {
    const input = {
      code: 'JP',
      code3: 'JPN',
      name: 'Japan',
      continent: 'Asia' as const,
    };
    await upsertCountry(db(), input);
    const result = await upsertCountry(db(), input);
    expect(result).toBe('unchanged');
  });

  it('returns "updated" when a field differs', async () => {
    await upsertCountry(db(), {
      code: 'FR',
      code3: 'FRA',
      name: 'France',
      continent: 'Europe',
    });
    const result = await upsertCountry(db(), {
      code: 'FR',
      code3: 'FRA',
      name: 'République française',
      continent: 'Europe',
    });
    expect(result).toBe('updated');
    const [row] = await db().select().from(countries).where(eq(countries.code, 'FR'));
    expect(row!.name).toBe('République française');
  });

  it('dry-run does not write', async () => {
    const result = await upsertCountry(
      db(),
      { code: 'DE', code3: 'DEU', name: 'Germany', continent: 'Europe' },
      { dryRun: true },
    );
    expect(result).toBe('inserted');
    const rows = await db().select().from(countries).where(eq(countries.code, 'DE'));
    expect(rows).toHaveLength(0);
  });

  it('throws on Zod-invalid input (bad continent)', async () => {
    await expect(
      upsertCountry(db(), {
        code: 'AU',
        code3: 'AUS',
        name: 'Australia',
        continent: 'Atlantis',
      }),
    ).rejects.toThrow();
  });

  it('throws on Zod-invalid input (missing required field)', async () => {
    await expect(upsertCountry(db(), { code: 'XX' })).rejects.toThrow();
  });

  it('returns "unchanged" on re-upsert with jsonb payload (key-order safe)', async () => {
    // Postgres jsonb does NOT preserve object key order on round-trip. The
    // upsert's deep-equal must be order-insensitive on objects (arrays stay
    // order-sensitive). This test would have failed with a naive
    // JSON.stringify diff.
    const input = {
      code: 'BR',
      code3: 'BRA',
      name: 'Brazil',
      continent: 'South America' as const,
      culture: {
        music: ['samba', 'bossa nova'],
        cuisine: ['feijoada'],
        traditions: ['carnival'],
        landmarks: [{ name: 'Christ the Redeemer', description: 'Statue', imageUrl: 'https://x' }],
      },
      facts: [
        { id: 'f1', title: 'Rainforest', content: 'Amazon', category: 'geography' as const },
      ],
      whyVisit: ['Beaches', 'Music'],
    };
    expect(await upsertCountry(db(), input)).toBe('inserted');
    expect(await upsertCountry(db(), input)).toBe('unchanged');
    // Same data with a different culture key order — should still be unchanged.
    expect(
      await upsertCountry(db(), {
        ...input,
        culture: {
          landmarks: input.culture.landmarks,
          traditions: input.culture.traditions,
          cuisine: input.culture.cuisine,
          music: input.culture.music,
        },
      }),
    ).toBe('unchanged');
  });

  it('detects a real array-order change as "updated"', async () => {
    // Arrays remain order-sensitive — flipping option order IS a real change
    // for sequenced content (e.g. learning path country order).
    const input = {
      code: 'PT',
      code3: 'PRT',
      name: 'Portugal',
      continent: 'Europe' as const,
      whyVisit: ['A', 'B', 'C'],
    };
    expect(await upsertCountry(db(), input)).toBe('inserted');
    expect(await upsertCountry(db(), { ...input, whyVisit: ['C', 'B', 'A'] })).toBe('updated');
  });
});

describe.skipIf(!integrationTestsEnabled)('upsertAchievement', () => {
  it('inserts, no-ops on re-upsert, updates on diff', async () => {
    const input = {
      slug: 'first_steps',
      title: 'First Steps',
      description: 'Explore your first country',
      category: 'exploration' as const,
      criteria: { type: 'countries_explored', threshold: 1 },
    };
    expect(await upsertAchievement(db(), input)).toBe('inserted');
    expect(await upsertAchievement(db(), input)).toBe('unchanged');
    expect(await upsertAchievement(db(), { ...input, title: 'Renamed' })).toBe('updated');
    const [row] = await db().select().from(achievements).where(eq(achievements.slug, 'first_steps'));
    expect(row!.title).toBe('Renamed');
  });

  it('throws on invalid criteria.type', async () => {
    await expect(
      upsertAchievement(db(), {
        slug: 'bad',
        title: 't',
        description: 'd',
        category: 'exploration',
        criteria: { type: 'made_up', threshold: 1 },
      }),
    ).rejects.toThrow();
  });
});

describe.skipIf(!integrationTestsEnabled)('upsertChallengeQuestion', () => {
  it('inserts with countryCode resolution', async () => {
    await createCountry({ code: 'NG', code3: 'NGA', name: 'Nigeria', continent: 'Africa' });
    const result = await upsertChallengeQuestion(db(), {
      countryCode: 'NG',
      slug: 'flag-1',
      type: 'multiple_choice',
      difficulty: 1,
      question: 'Which flag?',
      options: ['A', 'B', 'C', 'D'],
      correctIndex: 0,
    });
    expect(result).toBe('inserted');
    const rows = await db().select().from(challengeQuestions).where(eq(challengeQuestions.slug, 'flag-1'));
    expect(rows).toHaveLength(1);
  });

  it('throws when countryCode is unknown', async () => {
    await expect(
      upsertChallengeQuestion(db(), {
        countryCode: 'ZZ',
        slug: 'q1',
        type: 'multiple_choice',
        difficulty: 1,
        question: 'q',
        options: ['A', 'B'],
        correctIndex: 0,
      }),
    ).rejects.toThrow(/country code "ZZ" not found/);
  });

  it('re-upsert is unchanged; field edit updates', async () => {
    await createCountry({ code: 'JP', code3: 'JPN', name: 'Japan', continent: 'Asia' });
    const input = {
      countryCode: 'JP',
      slug: 'capital-1',
      type: 'multiple_choice' as const,
      difficulty: 2,
      question: 'Capital?',
      options: ['Tokyo', 'Osaka', 'Kyoto', 'Nara'],
      correctIndex: 0,
    };
    expect(await upsertChallengeQuestion(db(), input)).toBe('inserted');
    expect(await upsertChallengeQuestion(db(), input)).toBe('unchanged');
    expect(
      await upsertChallengeQuestion(db(), { ...input, question: 'What is the capital?' }),
    ).toBe('updated');
  });

  it('throws on correctIndex past options (cross-field refinement)', async () => {
    await createCountry({ code: 'FR', code3: 'FRA', name: 'France', continent: 'Europe' });
    await expect(
      upsertChallengeQuestion(db(), {
        countryCode: 'FR',
        slug: 'bad',
        type: 'multiple_choice',
        difficulty: 1,
        question: 'q',
        options: ['A', 'B'],
        correctIndex: 5,
      }),
    ).rejects.toThrow();
  });
});

describe.skipIf(!integrationTestsEnabled)('upsertLearningPath', () => {
  it('inserts with countryCodes → ids resolution', async () => {
    await createCountry({ code: 'NG', code3: 'NGA', name: 'Nigeria', continent: 'Africa' });
    await createCountry({ code: 'KE', code3: 'KEN', name: 'Kenya', continent: 'Africa' });
    const result = await upsertLearningPath(db(), {
      slug: 'africa-101',
      title: 'Africa 101',
      description: 'd',
      countryCodes: ['NG', 'KE'],
    });
    expect(result).toBe('inserted');
    const [row] = await db().select().from(learningPaths).where(eq(learningPaths.slug, 'africa-101'));
    expect(row!.countryIds).toHaveLength(2);
  });

  it('throws when any countryCode is unknown', async () => {
    await createCountry({ code: 'NG', code3: 'NGA', name: 'Nigeria', continent: 'Africa' });
    await expect(
      upsertLearningPath(db(), {
        slug: 'broken',
        title: 't',
        description: 'd',
        countryCodes: ['NG', 'ZZ'],
      }),
    ).rejects.toThrow(/country code\(s\) not found: ZZ/);
  });

  it('re-upsert is unchanged; field edit triggers update', async () => {
    await createCountry({ code: 'NG', code3: 'NGA', name: 'Nigeria', continent: 'Africa' });
    const input = {
      slug: 'africa-mini',
      title: 'Africa Mini',
      description: 'd',
      countryCodes: ['NG'],
    };
    expect(await upsertLearningPath(db(), input)).toBe('inserted');
    expect(await upsertLearningPath(db(), input)).toBe('unchanged');
    expect(await upsertLearningPath(db(), { ...input, title: 'Africa Mini v2' })).toBe('updated');
  });

  it('throws on empty countryCodes', async () => {
    await expect(
      upsertLearningPath(db(), { slug: 'empty', title: 't', description: 'd', countryCodes: [] }),
    ).rejects.toThrow();
  });
});

describe.skipIf(!integrationTestsEnabled)('isUnchanged (via achievement updatedAt drift)', () => {
  // The Date-equality branch in `isUnchanged` only fires on entity fields
  // typed as Date. The simplest exercise: an achievement with a non-default
  // `createdAt` then re-upsert with the same fields → unchanged. With a
  // different createdAt → updated. This validates Date.getTime() compare.
  it('treats two equal-valued Date instances as unchanged', async () => {
    const fixed = new Date('2026-01-01T00:00:00Z');
    const input = {
      slug: 'date-test',
      title: 'A',
      description: 'd',
      category: 'exploration' as const,
      criteria: { type: 'countries_explored', threshold: 1 },
      createdAt: fixed,
    };
    expect(await upsertAchievement(db(), input)).toBe('inserted');
    // Re-upsert with a fresh Date instance carrying the same value.
    expect(
      await upsertAchievement(db(), { ...input, createdAt: new Date(fixed.getTime()) }),
    ).toBe('unchanged');
  });

  it('treats different Date values as changed', async () => {
    const input = {
      slug: 'date-diff',
      title: 'A',
      description: 'd',
      category: 'exploration' as const,
      criteria: { type: 'countries_explored', threshold: 1 },
      createdAt: new Date('2026-01-01T00:00:00Z'),
    };
    expect(await upsertAchievement(db(), input)).toBe('inserted');
    expect(
      await upsertAchievement(db(), { ...input, createdAt: new Date('2026-06-01T00:00:00Z') }),
    ).toBe('updated');
  });
});

describe.skipIf(!integrationTestsEnabled)('upsertDailyDiscovery', () => {
  it('inserts new daily discovery', async () => {
    await createCountry({ code: 'JP', code3: 'JPN', name: 'Japan', continent: 'Asia' });
    const result = await upsertDailyDiscovery(db(), {
      countryCode: 'JP',
      featuredDate: '2026-05-23',
      previewFact: 'Did you know...',
    });
    expect(result).toBe('inserted');
    const rows = await db().select().from(dailyDiscoveries);
    expect(rows).toHaveLength(1);
  });

  it('updates the featured country for a date', async () => {
    await createCountry({ code: 'JP', code3: 'JPN', name: 'Japan', continent: 'Asia' });
    await createCountry({ code: 'FR', code3: 'FRA', name: 'France', continent: 'Europe' });
    await upsertDailyDiscovery(db(), {
      countryCode: 'JP',
      featuredDate: '2026-06-01',
      previewFact: 'Japan fact',
    });
    const result = await upsertDailyDiscovery(db(), {
      countryCode: 'FR',
      featuredDate: '2026-06-01',
      previewFact: 'France fact',
    });
    expect(result).toBe('updated');
  });

  it('rejects malformed featuredDate', async () => {
    await createCountry({ code: 'JP', code3: 'JPN', name: 'Japan', continent: 'Asia' });
    await expect(
      upsertDailyDiscovery(db(), {
        countryCode: 'JP',
        featuredDate: '23/05/2026',
        previewFact: 'x',
      }),
    ).rejects.toThrow();
  });
});

describe.skipIf(!integrationTestsEnabled)('resolveCountryId / resolveCountryIds', () => {
  it('resolves a single code', async () => {
    const c = await createCountry({ code: 'NG', code3: 'NGA', name: 'Nigeria', continent: 'Africa' });
    expect(await resolveCountryId(db(), 'NG')).toBe(c.id);
  });

  it('resolves an empty list to empty', async () => {
    expect(await resolveCountryIds(db(), [])).toEqual([]);
  });

  it('preserves input order', async () => {
    const a = await createCountry({ code: 'NG', code3: 'NGA', name: 'Nigeria', continent: 'Africa' });
    const b = await createCountry({ code: 'KE', code3: 'KEN', name: 'Kenya', continent: 'Africa' });
    expect(await resolveCountryIds(db(), ['KE', 'NG'])).toEqual([b.id, a.id]);
  });

  it('lists all missing codes in error', async () => {
    await expect(resolveCountryIds(db(), ['AA', 'BB'])).rejects.toThrow(/AA, BB/);
  });
});

describe.skipIf(!integrationTestsEnabled)('runUpserts', () => {
  it('aggregates inserted/updated/unchanged counts', async () => {
    const summary = await runUpserts(
      'countries',
      [
        { code: 'NG', code3: 'NGA', name: 'Nigeria', continent: 'Africa' },
        { code: 'KE', code3: 'KEN', name: 'Kenya', continent: 'Africa' },
      ],
      (r) => (r as { code: string }).code,
      (r) => upsertCountry(db(), r),
    );
    expect(summary).toEqual({
      table: 'countries',
      inserted: 2,
      updated: 0,
      unchanged: 0,
      errors: [],
    });
  });

  it('reports duplicate natural keys before any writes', async () => {
    const summary = await runUpserts(
      'countries',
      [
        { code: 'NG', code3: 'NGA', name: 'A', continent: 'Africa' },
        { code: 'NG', code3: 'NGB', name: 'B', continent: 'Africa' },
      ],
      (r) => (r as { code: string }).code,
      (r) => upsertCountry(db(), r),
    );
    expect(summary.errors).toHaveLength(1);
    expect(summary.errors[0]!.message).toMatch(/duplicate natural keys.*NG/);
    expect(summary.inserted).toBe(0);
    const rows = await db().select().from(countries);
    expect(rows).toHaveLength(0); // bailed before any writes
  });

  it('continues past per-row errors', async () => {
    const summary = await runUpserts(
      'countries',
      [
        { code: 'JP', code3: 'JPN', name: 'Japan', continent: 'Asia' },
        { code: 'us', code3: 'USA', name: 'lowercase code', continent: 'South America' }, // Zod rejects (regex)
        { code: 'FR', code3: 'FRA', name: 'France', continent: 'Europe' },
      ],
      (r) => (r as { code: string }).code,
      (r) => upsertCountry(db(), r),
    );
    expect(summary.inserted).toBe(2);
    expect(summary.errors).toHaveLength(1);
    expect(summary.errors[0]!.index).toBe(1);
  });

  it('reports keyOf-throwing rows as "(unknown)"', async () => {
    // Force keyOf to throw on the second row; runner should still report it
    // with key '(unknown)' rather than crashing.
    const summary = await runUpserts(
      'countries',
      [
        { code: 'NG', code3: 'NGA', name: 'Nigeria', continent: 'Africa' },
        null as never,
      ],
      (r) => {
        if (r === null) throw new Error('cannot derive key');
        return (r as { code: string }).code;
      },
      async (r) => {
        if (r === null) throw new Error('cannot upsert null');
        return upsertCountry(db(), r);
      },
    );
    expect(summary.errors).toHaveLength(1);
    expect(summary.errors[0]!.key).toBe('(unknown)');
  });

  it('formatSummary renders inserted/updated/unchanged/errors counts', () => {
    const s = {
      table: 'countries',
      inserted: 3,
      updated: 1,
      unchanged: 2,
      errors: [{ index: 4, key: 'XX', message: 'oops' }],
    };
    const out = formatSummary(s);
    expect(out).toContain('countries: inserted=3 updated=1 unchanged=2 errors=1');
    expect(out).toContain('[4] XX: oops');
  });
});
