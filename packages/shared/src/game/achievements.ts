import type { Achievement } from '../schemas/entities/achievement';

export interface PlayerStats {
  countriesExplored: number;
  challengesCompleted: number;
  perfectScores: number;
  streakDays: number;
  continentsTouched: string[];
  totalStars: number;
  countriesMastered: number;
}

/** The player's value and the target for a countable rule; `null` for rules
 *  that aren't tracked yet (`continent_complete`, `custom`). */
function measure(ach: Achievement, s: PlayerStats): [number, number] | null {
  const c = ach.criteria;
  switch (c.type) {
    case 'countries_explored':
      return [s.countriesExplored, c.threshold];
    case 'challenges_completed':
      return [s.challengesCompleted, c.threshold];
    case 'perfect_scores':
      return [s.perfectScores, c.threshold];
    case 'streak_days':
      return [s.streakDays, c.threshold];
    case 'continents_touched':
      return [s.continentsTouched.length, c.threshold];
    case 'stars_earned':
      return [s.totalStars, c.threshold];
    case 'countries_mastered':
      return [s.countriesMastered, c.threshold];
    case 'continent_complete':
    case 'custom':
      return null;
  }
}

export function isCriteriaMet(ach: Achievement, stats: PlayerStats): boolean {
  const m = measure(ach, stats);
  return m !== null && m[0] >= m[1];
}

/** 0..100 toward unlocking. */
export function achievementProgress(
  ach: Achievement,
  stats: PlayerStats,
  unlocked: boolean,
): number {
  if (unlocked) return 100;
  const m = measure(ach, stats);
  if (!m) return 0;
  const [value, threshold] = m;
  if (threshold <= 0) return 100;
  return Math.min(100, Math.max(0, Math.floor((value / threshold) * 100)));
}
