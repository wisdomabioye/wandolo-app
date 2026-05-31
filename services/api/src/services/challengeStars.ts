// Best challenge stars per country for a user — the data behind the learning-
// path node map and country-profile mastery display.
//
// Derived from `challenge_results` (the source of truth for scores), NOT from
// the dormant `user_progress.challenge_best_score` column (never written; the
// H-00 challenge-tab flow can reach a challenge without exploring, so a
// user_progress row isn't guaranteed). Countries with no attempt are absent
// from the map → callers default to 0 stars.

import { and, eq, inArray, sql } from 'drizzle-orm';
import { CHALLENGE_QUESTION_COUNT, type StarRating, starsForScore } from '@wandolo/shared';
import { db } from '../db/client.js';
import { challengeResults } from '../db/schema/challengeResults.js';

export async function bestStarsByCountry(
  userId: string,
  countryIds: readonly string[],
): Promise<Map<string, StarRating>> {
  const out = new Map<string, StarRating>();
  if (countryIds.length === 0) return out;

  const rows = await db()
    .select({
      countryId: challengeResults.countryId,
      best: sql<number>`max(${challengeResults.score})`,
    })
    .from(challengeResults)
    .where(
      and(
        eq(challengeResults.userId, userId),
        inArray(challengeResults.countryId, [...countryIds]),
      ),
    )
    .groupBy(challengeResults.countryId);

  for (const r of rows) {
    out.set(r.countryId, starsForScore(Number(r.best), CHALLENGE_QUESTION_COUNT));
  }
  return out;
}
