// Best challenge stars/scores per country for a user — the data behind the
// learning-path node map, country-profile mastery display, and the star-
// collection achievements (stars_earned / countries_mastered).
//
// Derived from `challenge_results` (the source of truth for scores), NOT from
// the dormant `user_progress.challenge_best_score` column (never written; the
// H-00 challenge-tab flow can reach a challenge without exploring, so a
// user_progress row isn't guaranteed). Countries with no attempt are absent
// from the maps → callers default to 0.

import { and, eq, inArray, sql } from 'drizzle-orm';
import { CHALLENGE_QUESTION_COUNT, MAX_STARS, type StarRating, starsForScore } from '@wandolo/shared';
import { db } from '../db/client.js';
import { challengeResults } from '../db/schema/challengeResults.js';

/** Best (max) challenge score per country. Pass `countryIds` to scope (e.g. a
 *  path's countries); omit for every country the user has attempted. An empty
 *  `countryIds` short-circuits to an empty map. */
export async function bestScoresByCountry(
  userId: string,
  countryIds?: readonly string[],
): Promise<Map<string, number>> {
  if (countryIds && countryIds.length === 0) return new Map();
  const where = countryIds
    ? and(eq(challengeResults.userId, userId), inArray(challengeResults.countryId, [...countryIds]))
    : eq(challengeResults.userId, userId);

  const rows = await db()
    .select({ countryId: challengeResults.countryId, best: sql<number>`max(${challengeResults.score})` })
    .from(challengeResults)
    .where(where)
    .groupBy(challengeResults.countryId);

  const out = new Map<string, number>();
  for (const r of rows) out.set(r.countryId, Number(r.best));
  return out;
}

/** Best stars per country (derived from best scores). */
export async function bestStarsByCountry(
  userId: string,
  countryIds: readonly string[],
): Promise<Map<string, StarRating>> {
  const scores = await bestScoresByCountry(userId, countryIds);
  const out = new Map<string, StarRating>();
  for (const [countryId, score] of scores) {
    out.set(countryId, starsForScore(score, CHALLENGE_QUESTION_COUNT));
  }
  return out;
}

export interface StarStats {
  /** Sum of best stars across all attempted countries. */
  totalStars: number;
  /** Count of countries 3-starred ("mastered"). */
  countriesMastered: number;
}

/** Pure: total stars + mastered-country count from a best-score-per-country map. */
export function starStatsFromScores(bestByCountry: ReadonlyMap<string, number>): StarStats {
  let totalStars = 0;
  let countriesMastered = 0;
  for (const score of bestByCountry.values()) {
    const stars = starsForScore(score, CHALLENGE_QUESTION_COUNT);
    totalStars += stars;
    if (stars === MAX_STARS) countriesMastered += 1;
  }
  return { totalStars, countriesMastered };
}

/** Star stats for a user. `fold` merges an in-flight attempt that isn't in the
 *  DB yet (challenge-submit evaluates achievements BEFORE inserting the result),
 *  so the snapshot reflects the attempt being scored right now. */
export async function starStatsForUser(
  userId: string,
  fold?: { countryId: string; score: number },
): Promise<StarStats> {
  const bests = await bestScoresByCountry(userId);
  if (fold && fold.score > (bests.get(fold.countryId) ?? 0)) {
    bests.set(fold.countryId, fold.score);
  }
  return starStatsFromScores(bests);
}
