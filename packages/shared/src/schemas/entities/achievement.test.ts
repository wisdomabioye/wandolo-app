import { describe, it, expect } from 'vitest';
import {
  AchievementSchema,
  NewAchievementSchema,
  AchievementCriteriaSchema,
} from './achievement';

const validFull = {
  id: '11111111-2222-3333-4444-555555555555',
  slug: 'first_steps',
  title: 'First Steps',
  description: 'Explore your first country',
  iconUrl: null,
  xpReward: 25,
  criteria: { type: 'countries_explored' as const, threshold: 1 },
  category: 'exploration' as const,
  tier: 'bronze' as const,
  isSecret: false,
  sortOrder: 0,
  createdAt: new Date(),
};

describe('AchievementSchema', () => {
  it('parses a valid row', () => {
    expect(() => AchievementSchema.parse(validFull)).not.toThrow();
  });

  it('rejects slug with uppercase chars', () => {
    expect(() => AchievementSchema.parse({ ...validFull, slug: 'First_Steps' })).toThrow();
  });

  it('rejects slug with spaces', () => {
    expect(() => AchievementSchema.parse({ ...validFull, slug: 'first steps' })).toThrow();
  });

  it('rejects unknown category', () => {
    expect(() =>
      AchievementSchema.parse({ ...validFull, category: 'made-up' as never }),
    ).toThrow();
  });

  it('rejects unknown tier', () => {
    expect(() =>
      AchievementSchema.parse({ ...validFull, tier: 'mythic' as never }),
    ).toThrow();
  });

  it('rejects negative xpReward', () => {
    expect(() =>
      AchievementSchema.parse({ ...validFull, xpReward: -1 }),
    ).toThrow();
  });

  it('round-trip parse stable', () => {
    const once = AchievementSchema.parse(validFull);
    expect(AchievementSchema.parse(once)).toEqual(once);
  });
});

describe('AchievementCriteriaSchema (discriminated union)', () => {
  it('parses all 7 criteria types', () => {
    const cases = [
      { type: 'countries_explored', threshold: 5 },
      { type: 'challenges_completed', threshold: 10 },
      { type: 'perfect_scores', threshold: 1 },
      { type: 'streak_days', threshold: 7 },
      { type: 'continents_touched', threshold: 5 },
      { type: 'continent_complete', continent: 'Africa' },
      { type: 'custom', customCheck: 'unlock_via_admin' },
    ];
    for (const c of cases) {
      expect(() => AchievementCriteriaSchema.parse(c)).not.toThrow();
    }
  });

  it('continent_complete requires continent (missing field fails)', () => {
    expect(() =>
      AchievementCriteriaSchema.parse({ type: 'continent_complete' }),
    ).toThrow();
  });

  it('continent_complete rejects unknown continent value', () => {
    expect(() =>
      AchievementCriteriaSchema.parse({
        type: 'continent_complete',
        continent: 'Atlantis',
      }),
    ).toThrow();
  });

  it('custom REQUIRES customCheck', () => {
    expect(() => AchievementCriteriaSchema.parse({ type: 'custom' })).toThrow();
  });

  it('threshold types REQUIRE threshold', () => {
    expect(() =>
      AchievementCriteriaSchema.parse({ type: 'countries_explored' }),
    ).toThrow();
  });

  it('rejects unknown discriminator', () => {
    expect(() =>
      AchievementCriteriaSchema.parse({ type: 'not_a_type', threshold: 1 }),
    ).toThrow();
  });
});

describe('NewAchievementSchema', () => {
  it('accepts minimal insert', () => {
    expect(() =>
      NewAchievementSchema.parse({
        slug: 'a-min',
        title: 'A',
        description: 'd',
        category: 'exploration',
        criteria: { type: 'countries_explored', threshold: 1 },
      }),
    ).not.toThrow();
  });
});
