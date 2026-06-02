// Per build-stages/B.md §B-05 — 9 criteria types covering all V1 achievements
// (A1-A10) plus V2 candidates from 07-GAMIFICATION.md §V2+ Ideas.
//
// Drift resolution: arch doc lists `xp_total` instead of `continents_touched`.
// A10 (Continental, V1) uses `continents_touched`, so B.md wins.
// `xp_total` isn't used by any V1 or V2 achievement, so it's omitted; easy
// to add later when a "Level Up" milestone achievement lands.
export const ACHIEVEMENT_CRITERIA_TYPES = [
  'countries_explored',
  'challenges_completed',
  'perfect_scores',
  'streak_days',
  'continents_touched',
  'continent_complete',
  // Star-collection (gamification deepening): total best-stars earned across
  // countries, and count of countries 3-starred ("mastered").
  'stars_earned',
  'countries_mastered',
  'custom',
] as const;

export type AchievementCriteriaType = (typeof ACHIEVEMENT_CRITERIA_TYPES)[number];
