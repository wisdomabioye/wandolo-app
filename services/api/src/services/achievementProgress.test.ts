import { describe, expect, it } from 'vitest';
import type { Achievement } from '@wandolo/shared';
import { progressForCriteria } from './achievementProgress.js';
import type { UserStatsSnapshot } from './achievementCheck.js';

function ach(criteria: Achievement['criteria']): Achievement {
  return {
    id: 'a1',
    slug: 's',
    title: 't',
    description: 'd',
    iconUrl: null,
    xpReward: 25,
    category: 'exploration',
    tier: 'bronze',
    isSecret: false,
    sortOrder: 0,
    createdAt: new Date(),
    criteria,
  };
}

const baseStats: UserStatsSnapshot = {
  countriesExplored: 4,
  challengesCompleted: 0,
  perfectScores: 0,
  streakDays: 0,
  continentsTouched: ['Africa'],
  totalStars: 0,
  countriesMastered: 0,
};

describe('progressForCriteria', () => {
  it('returns 100 when already unlocked, regardless of stats', () => {
    expect(progressForCriteria(ach({ type: 'countries_explored', threshold: 100 }), baseStats, true)).toBe(100);
  });

  it.each([
    [{ type: 'countries_explored', threshold: 10 } as const, { ...baseStats, countriesExplored: 4 }, 40],
    [{ type: 'challenges_completed', threshold: 5 } as const, { ...baseStats, challengesCompleted: 2 }, 40],
    [{ type: 'perfect_scores', threshold: 4 } as const, { ...baseStats, perfectScores: 1 }, 25],
    [{ type: 'streak_days', threshold: 7 } as const, { ...baseStats, streakDays: 3 }, 42],
    [{ type: 'continents_touched', threshold: 6 } as const, { ...baseStats, continentsTouched: ['Africa', 'Asia'] }, 33],
    [{ type: 'stars_earned', threshold: 30 } as const, { ...baseStats, totalStars: 9 }, 30],
    [{ type: 'countries_mastered', threshold: 5 } as const, { ...baseStats, countriesMastered: 2 }, 40],
  ])('numeric scaling: %j', (criteria, stats, expected) => {
    expect(progressForCriteria(ach(criteria), stats, false)).toBe(expected);
  });

  it('caps at 100 when value exceeds threshold', () => {
    expect(
      progressForCriteria(ach({ type: 'countries_explored', threshold: 5 }), {
        ...baseStats,
        countriesExplored: 999,
      }, false),
    ).toBe(100);
  });

  it('floors at 0 for negative inputs', () => {
    expect(
      progressForCriteria(ach({ type: 'streak_days', threshold: 7 }), {
        ...baseStats,
        streakDays: -3,
      }, false),
    ).toBe(0);
  });

  it('continent_complete + custom return 0 when locked', () => {
    expect(
      progressForCriteria(ach({ type: 'continent_complete', continent: 'Africa' }), baseStats, false),
    ).toBe(0);
    expect(
      progressForCriteria(ach({ type: 'custom', customCheck: 'foo' }), baseStats, false),
    ).toBe(0);
  });

  it('handles non-positive threshold defensively', () => {
    expect(
      progressForCriteria(ach({ type: 'countries_explored', threshold: 0 }), baseStats, false),
    ).toBe(100);
  });
});
