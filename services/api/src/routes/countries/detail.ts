// GET /countries/:id — full country profile + optional user_progress overlay.
// Per F-03. `:id` accepts UUID or ISO 3166-1 alpha-2/alpha-3 code.
//
// Auth: optional. Anonymous + authenticated both get the country payload;
// authenticated calls additionally include the caller's progress row (or
// null if they haven't explored it yet).
//
// Cache: 12h per (countryKey, userId|none). Per-user keys keep the overlay
// fresh without invalidating the whole catalog on every progress mutation.

import type { FastifyPluginAsync } from 'fastify';
import { and, eq } from 'drizzle-orm';
import { z } from 'zod';
import {
  COUNTRIES_PATHS,
  type CountryDetailResponse,
} from '@wandolo/shared';
import { CACHE_TTL, cacheGet, cacheSet } from '../../cache.js';
import { db } from '../../db/client.js';
import { countries } from '../../db/schema/countries.js';
import { userProgress } from '../../db/schema/userProgress.js';
import { AppError } from '../../plugins/errorHandler.js';
import { validateParams } from '../../plugins/validateBody.js';
import { countryDetailCacheKey } from '../../services/cacheKeys.js';
import { buildCountryLookup } from '../../services/countryLookup.js';

const DetailParamsSchema = z.object({
  // Accept anything reasonable; resolve UUID vs ISO at runtime.
  id: z.string().min(2).max(36),
});

const detailCountryRoute: FastifyPluginAsync = async (fastify) => {
  fastify.get(
    COUNTRIES_PATHS.detail,
    { preHandler: fastify.authenticateOptional },
    async (req, reply) => {
      const { id } = validateParams(req.params, DetailParamsSchema);
      const userId = req.user?.id ?? null;

      const key = countryDetailCacheKey(id, userId);
      const cached = await cacheGet<CountryDetailResponse>(key);
      if (cached) {
        return reply.code(200).send({ success: true, data: cached });
      }

      const lookup = buildCountryLookup(id);
      if (!lookup) {
        throw new AppError('NOT_FOUND', `Country '${id}' not found.`);
      }

      const rows = await db()
        .select()
        .from(countries)
        .where(and(lookup, eq(countries.isActive, true)))
        .limit(1);
      const country = rows[0];
      if (!country) {
        throw new AppError('NOT_FOUND', `Country '${id}' not found.`);
      }

      let progress: CountryDetailResponse['userProgress'] = null;
      if (userId) {
        const progressRows = await db()
          .select()
          .from(userProgress)
          .where(
            and(eq(userProgress.userId, userId), eq(userProgress.countryId, country.id)),
          )
          .limit(1);
        progress = progressRows[0] ?? null;
      }

      const response: CountryDetailResponse = {
        country,
        userProgress: progress,
      };
      await cacheSet(key, response, CACHE_TTL.countryDetail);
      return reply.code(200).send({ success: true, data: response });
    },
  );
};

export default detailCountryRoute;
