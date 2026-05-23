// Per build-stages/B.md §B-05 — 5 categories. Reconciled against arch doc
// (which had 4) by adding `social` for V2 social-share / friend-driven
// achievements that are already in 06-FEATURES-V2.md.
export const ACHIEVEMENT_CATEGORIES = [
  'exploration',
  'challenges',
  'streaks',
  'milestones',
  'social',
] as const;

export type AchievementCategory = (typeof ACHIEVEMENT_CATEGORIES)[number];
