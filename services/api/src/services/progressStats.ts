// I-05 — Build a `ProgressStatsResponse` for a single user.
//
// Pure data layer: takes a userId, runs the aggregate SQL, returns the
// typed payload. Caching + auth live in the route handler.
//
// Sources:
//   - `users` row: xp, level, streak + denormalised counters.
//   - `user_progress JOIN countries`: per-continent breakdown.
//   - `challenge_results`: avg score + total time.

import { and, eq, isNull, sql } from 'drizzle-orm';
import {
  CONTINENTS,
  type Continent,
  type CountriesByContinent,
  type ProgressStatsResponse,
  calculateLevel,
  LEVEL_TABLE,
  MAX_LEVEL,
} from '@wandolo/shared';
import { db } from '../db/client.js';
import { challengeResults } from '../db/schema/challengeResults.js';
import { countries } from '../db/schema/countries.js';
import { userProgress } from '../db/schema/userProgress.js';
import { users } from '../db/schema/users.js';

/** Empty per-continent map — every CONTINENT present at 0. */
function emptyContinentMap(): CountriesByContinent {
  return Object.fromEntries(CONTINENTS.map((c) => [c, 0])) as CountriesByContinent;
}

/** XP needed to *reach* the next level. `0` when already at MAX_LEVEL. */
function xpToNextLevel(currentLevel: number, currentXp: number): number {
  if (currentLevel >= MAX_LEVEL) return 0;
  const next = LEVEL_TABLE[currentLevel];
  if (!next) return 0;
  return Math.max(0, next.cumulativeXp - currentXp);
}

/** Build the stats payload. Returns `null` if the user doesn't exist
 *  (soft-deleted or never created). */
export async function buildProgressStats(
  userId: string,
): Promise<ProgressStatsResponse | null> {
  const client = db();

  const userRows = await client
    .select()
    .from(users)
    .where(and(eq(users.id, userId), isNull(users.deletedAt)))
    .limit(1);
  const user = userRows[0];
  if (!user) return null;

  const [perContinentRows, challengeAggRow] = await Promise.all([
    client
      .select({
        continent: countries.continent,
        count: sql<number>`count(*)::int`,
      })
      .from(userProgress)
      .innerJoin(countries, eq(countries.id, userProgress.countryId))
      .where(eq(userProgress.userId, userId))
      .groupBy(countries.continent),
    client
      .select({
        // Express score-percentage as `score / total`; AVG handles the
        // division across rows. `coalesce` so an empty set yields 0 / 0.
        avgScore: sql<string>`coalesce(avg(${challengeResults.score}::numeric / nullif(${challengeResults.totalQuestions}, 0)), 0)`,
        totalTimeSec: sql<number>`coalesce(sum(${challengeResults.timeSeconds}), 0)::int`,
      })
      .from(challengeResults)
      .where(eq(challengeResults.userId, userId)),
  ]);

  const countriesByContinent = emptyContinentMap();
  let countriesExplored = 0;
  for (const row of perContinentRows) {
    const c = row.continent as Continent;
    countriesByContinent[c] = row.count;
    countriesExplored += row.count;
  }

  const challenge = challengeAggRow[0];
  // `avgScore` arrives as a numeric-cast string from PG; parse defensively.
  const averageChallengeScore = challenge
    ? Math.min(1, Math.max(0, Number.parseFloat(String(challenge.avgScore)) || 0))
    : 0;
  const totalTimeSec = challenge?.totalTimeSec ?? 0;

  // Re-derive the user's current level from xpTotal so a counter drift in
  // `users.level` doesn't propagate here.
  const level = calculateLevel(user.xpTotal);

  return {
    xpTotal: user.xpTotal,
    level,
    xpToNextLevel: xpToNextLevel(level, user.xpTotal),
    streakDays: user.streakDays,
    countriesExplored,
    countriesByContinent,
    challengesCompleted: user.challengesCompletedCount,
    perfectScoresCount: user.perfectScoresCount,
    averageChallengeScore,
    totalTimeExploringMinutes: Math.floor(totalTimeSec / 60),
  };
}
