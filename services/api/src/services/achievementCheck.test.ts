import { describe, expect, it } from 'vitest';
import type { Achievement } from '@wandolo/shared';
import { isCriteriaMet, newlyUnlocked, type UserStatsSnapshot } from './achievementCheck.js';

function ach(partial: Partial<Achievement> & Pick<Achievement, 'criteria'>): Achievement {
  return {
    id: partial.id ?? crypto.randomUUID(),
    slug: 'test-ach',
    title: 'Test',
    description: 'Test',
    iconUrl: null,
    xpReward: 25,
    category: 'exploration',
    tier: 'bronze',
    isSecret: false,
    sortOrder: 0,
    createdAt: new Date(),
    ...partial,
  };
}

const stats: UserStatsSnapshot = {
  countriesExplored: 5,
  challengesCompleted: 1,
  perfectScores: 0,
  streakDays: 3,
  continentsTouched: ['Africa', 'Europe'],
  totalStars: 8,
  countriesMastered: 2,
};

describe('isCriteriaMet', () => {
  it('countries_explored — threshold met', () => {
    expect(
      isCriteriaMet(ach({ criteria: { type: 'countries_explored', threshold: 5 } }), stats),
    ).toBe(true);
  });

  it('countries_explored — threshold not met', () => {
    expect(
      isCriteriaMet(ach({ criteria: { type: 'countries_explored', threshold: 10 } }), stats),
    ).toBe(false);
  });

  it('streak_days', () => {
    expect(
      isCriteriaMet(ach({ criteria: { type: 'streak_days', threshold: 3 } }), stats),
    ).toBe(true);
  });

  it('continents_touched counts the array length', () => {
    expect(
      isCriteriaMet(ach({ criteria: { type: 'continents_touched', threshold: 2 } }), stats),
    ).toBe(true);
    expect(
      isCriteriaMet(ach({ criteria: { type: 'continents_touched', threshold: 3 } }), stats),
    ).toBe(false);
  });

  it('stars_earned — met at/above threshold, not below', () => {
    expect(isCriteriaMet(ach({ criteria: { type: 'stars_earned', threshold: 8 } }), stats)).toBe(true);
    expect(isCriteriaMet(ach({ criteria: { type: 'stars_earned', threshold: 9 } }), stats)).toBe(false);
  });

  it('countries_mastered — met at/above threshold, not below', () => {
    expect(isCriteriaMet(ach({ criteria: { type: 'countries_mastered', threshold: 2 } }), stats)).toBe(true);
    expect(isCriteriaMet(ach({ criteria: { type: 'countries_mastered', threshold: 3 } }), stats)).toBe(false);
  });

  it('continent_complete + custom return false in the pure evaluator', () => {
    expect(
      isCriteriaMet(
        ach({ criteria: { type: 'continent_complete', continent: 'Africa' } }),
        stats,
      ),
    ).toBe(false);
    expect(
      isCriteriaMet(ach({ criteria: { type: 'custom', customCheck: 'foo' } }), stats),
    ).toBe(false);
  });
});

describe('newlyUnlocked', () => {
  it('excludes already-unlocked + criteria-not-met', () => {
    const a1 = ach({
      id: '11111111-1111-4111-8111-111111111111',
      criteria: { type: 'countries_explored', threshold: 1 },
    });
    const a2 = ach({
      id: '22222222-2222-4222-8222-222222222222',
      criteria: { type: 'countries_explored', threshold: 5 },
    });
    const a3 = ach({
      id: '33333333-3333-4333-8333-333333333333',
      criteria: { type: 'countries_explored', threshold: 50 },
    });
    const out = newlyUnlocked([a1, a2, a3], new Set([a1.id]), stats);
    expect(out.map((a) => a.id)).toEqual([a2.id]);
  });
});
