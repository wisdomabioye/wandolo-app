// GET /daily — today's discovery + optional `userExplored` overlay. Per F-05.
//
// Strategy:
//   1. Hit `daily:{date}` in Redis (48h TTL). Cache miss → fall through.
//   2. Look up daily_discoveries by featuredDate. Hit → join + return.
//   3. Miss → deterministic selector picks today's country from active +
//      not-featured-in-last-50-days, then INSERT (UNIQUE(featured_date)
//      handles concurrent first-of-day races: we re-SELECT on conflict).
//   4. Cache the response.
//   5. If authenticated, layer `userExplored` per-request (not cached).
//
// The lazy-create-on-first-GET path means F-05 ships without P-04 cron;
// when the cron lands it can call the same picker for prewarming.

import type { FastifyPluginAsync } from 'fastify';
import { and, desc, eq, gte, notInArray } from 'drizzle-orm';
import {
  DAILY_PATHS,
  type DailyResponse,
} from '@wandolo/shared';
import { cacheGet, cacheSet, CACHE_TTL } from '../../cache.js';
import { db } from '../../db/client.js';
import { countries } from '../../db/schema/countries.js';
import { dailyDiscoveries } from '../../db/schema/dailyDiscoveries.js';
import { AppError } from '../../plugins/errorHandler.js';
import { dailyCacheKey } from '../../services/cacheKeys.js';
import { pickDailyCountry, utcDateString } from '../../services/dailyPicker.js';
import { hasUserExploredCountry } from '../../services/userProgress.js';

/** Cached shape — `userExplored` is NOT cached (per-user, layered post-cache). */
type CachedDaily = Omit<DailyResponse, 'userExplored'>;

const NO_REPEAT_DAYS = 50;

async function loadOrCreateForDate(dateString: string): Promise<CachedDaily> {
  // Step 1: existing row?
  const existing = await db()
    .select({
      country: countries,
      discovery: dailyDiscoveries,
    })
    .from(dailyDiscoveries)
    .innerJoin(countries, eq(countries.id, dailyDiscoveries.countryId))
    .where(eq(dailyDiscoveries.featuredDate, dateString))
    .limit(1);
  if (existing[0]) {
    const { country, discovery } = existing[0];
    return {
      date: dateString,
      country,
      headline: discovery.headline,
      previewFact: discovery.previewFact,
    };
  }

  // Step 2: candidate pool — active, not featured in last 50 days.
  const cutoff = new Date(Date.now() - NO_REPEAT_DAYS * 86_400_000);
  const cutoffDateString = utcDateString(cutoff);
  const recent = await db()
    .select({ countryId: dailyDiscoveries.countryId })
    .from(dailyDiscoveries)
    .where(gte(dailyDiscoveries.featuredDate, cutoffDateString));
  const recentIds = recent.map((r) => r.countryId);

  const whereActive = eq(countries.isActive, true);
  const where = recentIds.length > 0
    ? and(whereActive, notInArray(countries.id, recentIds))
    : whereActive;
  const pool = await db()
    .select()
    .from(countries)
    .where(where)
    .orderBy(desc(countries.code));
  if (pool.length === 0) {
    throw new AppError('INTERNAL_ERROR', 'No countries available for daily discovery.');
  }

  const picked = pickDailyCountry(dateString, pool);
  if (!picked) {
    throw new AppError('INTERNAL_ERROR', 'Daily picker returned no country.');
  }
  const previewFact = picked.facts?.[0]?.content ?? `Discover ${picked.name}.`;

  // Step 3: INSERT — concurrent first-of-day request might beat us. The
  // featured_date UNIQUE constraint catches duplicates; we re-SELECT on
  // conflict to return the row that won the race.
  try {
    await db()
      .insert(dailyDiscoveries)
      .values({
        countryId: picked.id,
        featuredDate: dateString,
        previewFact,
      });
  } catch (err) {
    const cause = (err as { cause?: { constraint_name?: string } }).cause;
    if (cause?.constraint_name !== 'daily_discoveries_featured_date_unique') {
      throw err;
    }
    // fall through to re-SELECT below
  }

  const finalRow = await db()
    .select({ country: countries, discovery: dailyDiscoveries })
    .from(dailyDiscoveries)
    .innerJoin(countries, eq(countries.id, dailyDiscoveries.countryId))
    .where(eq(dailyDiscoveries.featuredDate, dateString))
    .limit(1);
  const row = finalRow[0];
  if (!row) {
    throw new AppError('INTERNAL_ERROR', 'Daily discovery vanished after insert.');
  }
  return {
    date: dateString,
    country: row.country,
    headline: row.discovery.headline,
    previewFact: row.discovery.previewFact,
  };
}

const dailyRoute: FastifyPluginAsync = async (fastify) => {
  fastify.get(
    DAILY_PATHS.today,
    { preHandler: fastify.authenticateOptional },
    async (req, reply) => {
      const dateString = utcDateString(new Date());
      const cacheK = dailyCacheKey(dateString);

      let cached = await cacheGet<CachedDaily>(cacheK);
      if (!cached) {
        cached = await loadOrCreateForDate(dateString);
        await cacheSet(cacheK, cached, CACHE_TTL.daily);
      }

      const userId = req.user?.id ?? null;
      const userExplored = userId
        ? await hasUserExploredCountry(userId, cached.country.id)
        : false;

      const response: DailyResponse = { ...cached, userExplored };
      return reply.code(200).send({ success: true, data: response });
    },
  );
};

export default dailyRoute;
