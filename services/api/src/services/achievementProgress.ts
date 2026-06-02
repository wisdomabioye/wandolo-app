// I-07 — Compute 0..100 progress per achievement for a given user.
//
// Numeric criteria (7 of 9 types) use `min(100, floor(value / threshold * 100))`.
// `continent_complete` + `custom` aren't progress-trackable in V1 — they
// report 0% when locked, 100% when unlocked.

import type { Achievement } from '@wandolo/shared';
import type { UserStatsSnapshot } from './achievementCheck.js';

export function progressForCriteria(
  ach: Achievement,
  stats: UserStatsSnapshot,
  unlocked: boolean,
): number {
  if (unlocked) return 100;
  const { criteria } = ach;
  switch (criteria.type) {
    case 'countries_explored':
      return scale(stats.countriesExplored, criteria.threshold);
    case 'challenges_completed':
      return scale(stats.challengesCompleted, criteria.threshold);
    case 'perfect_scores':
      return scale(stats.perfectScores, criteria.threshold);
    case 'streak_days':
      return scale(stats.streakDays, criteria.threshold);
    case 'continents_touched':
      return scale(stats.continentsTouched.length, criteria.threshold);
    case 'stars_earned':
      return scale(stats.totalStars, criteria.threshold);
    case 'countries_mastered':
      return scale(stats.countriesMastered, criteria.threshold);
    case 'continent_complete':
    case 'custom':
      // Not progress-trackable in V1 — surface 0% locked.
      return 0;
  }
}

function scale(value: number, threshold: number): number {
  if (threshold <= 0) return 100;
  return Math.min(100, Math.max(0, Math.floor((value / threshold) * 100)));
}
