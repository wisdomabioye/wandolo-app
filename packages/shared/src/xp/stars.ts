// Star ratings for challenge scores (Candy-Crush-style mastery). A country's
// challenge yields 0–3 stars; the UI shows best-ever stars per country and
// drives the learning-path node map. Pure + total-agnostic so the same rule
// works if the question count ever changes.
//
//   perfect            → 3 ★★★
//   one wrong          → 2 ★★
//   at least one right → 1 ★
//   zero               → 0
//
// Per 07-GAMIFICATION — stars are a presentation layer over the existing
// challenge score (source of truth: `challenge_results`), not a new currency.

/** Max stars a single challenge can award. */
export const MAX_STARS = 3;

export type StarRating = 0 | 1 | 2 | 3;

/** Stars for a single challenge result. Clamps defensively; `total <= 0` → 0. */
export function starsForScore(score: number, total: number): StarRating {
  if (total <= 0 || score <= 0) return 0;
  if (score >= total) return MAX_STARS;
  if (score >= total - 1) return 2;
  return 1;
}
