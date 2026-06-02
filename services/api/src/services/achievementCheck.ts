// Evaluate which achievements a user has just unlocked.
//
// Pure evaluator over an in-memory user-stats snapshot — DB IO (insert into
// user_achievements + XP credit) is the caller's job. Keeping it pure means
// F-04 can call it directly today, and I-06 can wrap a richer evaluator
// around the same predicate without forcing a route rewrite.

import type { Achievement } from '@wandolo/shared';

export interface UserStatsSnapshot {
  /** Distinct countries explored (denorm on users.countries_explored_count). */
  countriesExplored: number;
  /** Total challenges with score > 0 (users.challenges_completed_count). */
  challengesCompleted: number;
  /** Total 5/5 challenge attempts (users.perfect_scores_count). */
  perfectScores: number;
  /** Current streak length in days (users.streak_days). */
  streakDays: number;
  /** Distinct continents touched (users.continents_touched). */
  continentsTouched: string[];
  /** Sum of best challenge stars across countries (challenge_results). */
  totalStars: number;
  /** Count of countries 3-starred ("mastered"). */
  countriesMastered: number;
}

export function isCriteriaMet(
  ach: Achievement,
  stats: UserStatsSnapshot,
): boolean {
  switch (ach.criteria.type) {
    case 'countries_explored':
      return stats.countriesExplored >= ach.criteria.threshold;
    case 'challenges_completed':
      return stats.challengesCompleted >= ach.criteria.threshold;
    case 'perfect_scores':
      return stats.perfectScores >= ach.criteria.threshold;
    case 'streak_days':
      return stats.streakDays >= ach.criteria.threshold;
    case 'continents_touched':
      // A10: spec calls out 6 continents excluding Antarctica. We don't
      // gate the union here — the catalog row decides the threshold.
      return stats.continentsTouched.length >= ach.criteria.threshold;
    case 'stars_earned':
      return stats.totalStars >= ach.criteria.threshold;
    case 'countries_mastered':
      return stats.countriesMastered >= ach.criteria.threshold;
    case 'continent_complete':
      // Needs per-continent country totals — out of scope for the pure
      // evaluator. Caller (I-06) supplies a richer wrapper when ready.
      return false;
    case 'custom':
      // `customCheck` is a string key; resolution lives in I-06.
      return false;
  }
}

/**
 * Filter `allAchievements` to those that:
 *  1. Are not already in `alreadyUnlockedIds`, and
 *  2. Have their criteria satisfied by `stats`.
 */
export function newlyUnlocked(
  allAchievements: Achievement[],
  alreadyUnlockedIds: ReadonlySet<string>,
  stats: UserStatsSnapshot,
): Achievement[] {
  return allAchievements.filter(
    (a) => !alreadyUnlockedIds.has(a.id) && isCriteriaMet(a, stats),
  );
}
