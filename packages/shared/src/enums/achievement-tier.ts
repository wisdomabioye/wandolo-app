// Per build-stages/B.md §B-05 — 5 tiers. Reconciled against arch doc
// (which had 4) by including `diamond` as the top-tier reserve called
// out in B.md. V1 achievements (A1-A10) only use bronze/silver/gold;
// platinum/diamond exist for V2 long-tail achievements.
export const ACHIEVEMENT_TIERS = [
  'bronze',
  'silver',
  'gold',
  'platinum',
  'diamond',
] as const;

export type AchievementTier = (typeof ACHIEVEMENT_TIERS)[number];
