// GET /countries — list + filter + Redis cache. Per F-02.
//
// Filters: continent (multi-select enum), search (accent/case-insensitive substring).
// Pagination: page/limit per shared `PaginationQuerySchema` (default 50, max 100).
// Cache: 24h per (continent, search, page, limit) tuple — catalog churn is rare.

import type { FastifyPluginAsync } from 'fastify';
import { and, asc, eq, inArray, sql as drizzleSql } from 'drizzle-orm';
import {
  COUNTRIES_PATHS,
  CountriesListQuerySchema,
  type CountriesListResponse,
} from '@wandolo/shared';
import { CACHE_TTL, cacheGet, cacheSet } from '../../cache.js';
import { db } from '../../db/client.js';
import { countries } from '../../db/schema/countries.js';
import { validateQuery } from '../../plugins/validateBody.js';
import { countriesListCacheKey } from '../../services/cacheKeys.js';

const listCountriesRoute: FastifyPluginAsync = async (fastify) => {
  fastify.get(COUNTRIES_PATHS.list, async (req, reply) => {
    const { continent, search, page, limit } = validateQuery(
      req.query,
      CountriesListQuerySchema,
    );

    const key = countriesListCacheKey({ continent, search, page, limit });
    const cached = await cacheGet<CountriesListResponse>(key);
    if (cached) {
      return reply.code(200).send({ success: true, data: cached });
    }

    // Build WHERE: is_active = true ∧ (continent?) ∧ (search?)
    // Accent-insensitive search uses the `unaccent` extension (installed in B-01).
    const conditions = [eq(countries.isActive, true)];
    // Guard on non-empty: `inArray(col, [])` compiles to `IN ()` → matches
    // nothing. The schema already normalizes (absent/empty → undefined).
    if (continent && continent.length > 0) {
      conditions.push(inArray(countries.continent, continent));
    }
    if (search) {
      conditions.push(
        drizzleSql`unaccent(${countries.name}) ILIKE unaccent(${'%' + search + '%'})`,
      );
    }
    const where = and(...conditions);

    const offset = (page - 1) * limit;

    const [rows, totalRows] = await Promise.all([
      db()
        .select()
        .from(countries)
        .where(where)
        .orderBy(asc(countries.name))
        .limit(limit)
        .offset(offset),
      db()
        .select({ count: drizzleSql<number>`count(*)::int` })
        .from(countries)
        .where(where),
    ]);

    const total = totalRows[0]?.count ?? 0;
    const response: CountriesListResponse = {
      items: rows,
      total,
      page,
      limit,
      hasMore: offset + rows.length < total,
    };

    await cacheSet(key, response, CACHE_TTL.countriesList);
    return reply.code(200).send({ success: true, data: response });
  });
};

export default listCountriesRoute;
