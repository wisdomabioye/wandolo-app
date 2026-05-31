// /paths endpoints. Per L-01.
//
// GET /paths            → list with per-user progress overlay (1h Redis).
// GET /paths/:id        → single path + per-country overlay (60s Redis).
//
// Progress = countries the user has `completed=true` for, divided by the
// path's `countryIds[]` length. Premium-locked paths are returned with
// `locked: true` for non-premium callers (mobile gates render).

import type { FastifyPluginAsync } from 'fastify';
import { and, asc, eq, inArray } from 'drizzle-orm';
import { z } from 'zod';
import {
  type LearningPath,
  MAX_STARS,
  PATHS_PATHS,
  type PathCountry,
  type PathDetailResponse,
  type PathWithProgress,
  type PathsListResponse,
} from '@wandolo/shared';
import { cacheGet, cacheSet } from '../../cache.js';
import { db } from '../../db/client.js';
import { countries } from '../../db/schema/countries.js';
import { learningPaths } from '../../db/schema/learningPaths.js';
import { userProgress } from '../../db/schema/userProgress.js';
import { AppError } from '../../plugins/errorHandler.js';
import { validateParams } from '../../plugins/validateBody.js';
import {
  pathDetailCacheKey,
  pathsListCacheKey,
} from '../../services/cacheKeys.js';
import { bestStarsByCountry } from '../../services/challengeStars.js';
import { UUID_RE } from '../../services/countryLookup.js';
import { getLiveUser } from '../../services/userProgress.js';

/** TTL constants — paths list cache lives 1h; detail (per-user) 60s. */
const PATHS_LIST_TTL_SECONDS = 60 * 60;
const PATH_DETAIL_TTL_SECONDS = 60;

const DetailParamsSchema = z.object({ id: z.string().min(1).max(64) });

interface ProgressInputs {
  /** Country IDs the user has explored with `completed=true`. */
  completedCountryIds: ReadonlySet<string>;
  /** Best stars (0–3) per country id; absent → 0. */
  starsByCountry: ReadonlyMap<string, number>;
  isPremium: boolean;
}

function buildPathWithProgress(
  path: LearningPath,
  inputs: ProgressInputs,
): PathWithProgress {
  const ids = path.countryIds ?? [];
  const total = ids.length;
  const done = ids.filter((id) => inputs.completedCountryIds.has(id)).length;
  const progress = total === 0 ? 0 : Math.min(100, Math.floor((done / total) * 100));
  const completed = total > 0 && done === total;
  const locked = path.isPremium && !inputs.isPremium;
  const starsEarned = ids.reduce((sum, id) => sum + (inputs.starsByCountry.get(id) ?? 0), 0);
  const starsPossible = total * MAX_STARS;
  return { ...path, progress, completed, locked, starsEarned, starsPossible };
}

const pathsRoutes: FastifyPluginAsync = async (fastify) => {
  // ── GET /paths ─────────────────────────────────────────────────────────
  fastify.get(
    PATHS_PATHS.list,
    { preHandler: fastify.authenticate },
    async (req, reply) => {
      const userId = req.user!.id;
      const cacheK = pathsListCacheKey(userId);
      const cached = await cacheGet<PathsListResponse>(cacheK);
      if (cached) {
        return reply.code(200).send({ success: true, data: cached });
      }

      const user = await getLiveUser(userId);
      if (!user) {
        throw new AppError('AUTH_REQUIRED', 'User no longer exists; re-authenticate');
      }

      const [pathRows, completedRows] = await Promise.all([
        db()
          .select()
          .from(learningPaths)
          .where(eq(learningPaths.isActive, true))
          .orderBy(asc(learningPaths.sortOrder)),
        db()
          .select({ countryId: userProgress.countryId })
          .from(userProgress)
          .where(and(eq(userProgress.userId, userId), eq(userProgress.completed, true))),
      ]);

      const completed = new Set(completedRows.map((r) => r.countryId));
      // Best stars for every country across all paths, in one query.
      const allCountryIds = [...new Set(pathRows.flatMap((p) => p.countryIds ?? []))];
      const starsByCountry = await bestStarsByCountry(userId, allCountryIds);
      const items = pathRows.map((p) =>
        buildPathWithProgress(p, {
          completedCountryIds: completed,
          starsByCountry,
          isPremium: user.isPremium,
        }),
      );
      const response: PathsListResponse = { items };
      await cacheSet(cacheK, response, PATHS_LIST_TTL_SECONDS);
      return reply.code(200).send({ success: true, data: response });
    },
  );

  // ── GET /paths/:id ─────────────────────────────────────────────────────
  fastify.get(
    PATHS_PATHS.detail,
    { preHandler: fastify.authenticate },
    async (req, reply) => {
      const { id } = validateParams(req.params, DetailParamsSchema);
      const userId = req.user!.id;
      const cacheK = pathDetailCacheKey(id, userId);
      const cached = await cacheGet<PathDetailResponse>(cacheK);
      if (cached) {
        return reply.code(200).send({ success: true, data: cached });
      }

      // Look up by id OR slug — make the endpoint forgiving of URL-friendly IDs.
      const path = (
        await db()
          .select()
          .from(learningPaths)
          .where(
            and(
              eq(learningPaths.isActive, true),
              // `id` is allowed to be uuid OR slug. Use UUID regex (length is
              // ambiguous — slugs may also be 36 chars within the max(64) cap).
              UUID_RE.test(id)
                ? eq(learningPaths.id, id)
                : eq(learningPaths.slug, id),
            ),
          )
          .limit(1)
      )[0];
      if (!path) {
        throw new AppError('NOT_FOUND', `Path '${id}' not found.`);
      }

      const user = await getLiveUser(userId);
      if (!user) {
        throw new AppError('AUTH_REQUIRED', 'User no longer exists; re-authenticate');
      }

      const countryIds = path.countryIds ?? [];
      const [countryRows, progressRows] = await Promise.all([
        countryIds.length > 0
          ? db().select().from(countries).where(inArray(countries.id, countryIds))
          : Promise.resolve([]),
        countryIds.length > 0
          ? db()
              .select({
                countryId: userProgress.countryId,
                completed: userProgress.completed,
              })
              .from(userProgress)
              .where(
                and(
                  eq(userProgress.userId, userId),
                  inArray(userProgress.countryId, countryIds),
                ),
              )
          : Promise.resolve([]),
      ]);

      const starsByCountry = await bestStarsByCountry(userId, countryIds);
      const progressByCountry = new Map(
        progressRows.map((p) => [p.countryId, p.completed]),
      );
      const countriesById = new Map(countryRows.map((c) => [c.id, c]));

      // Preserve the order encoded in `countryIds[]`.
      const orderedCountries: PathCountry[] = countryIds
        .map((cid): PathCountry | null => {
          const c = countriesById.get(cid);
          if (!c) return null;
          const completed = progressByCountry.get(cid) === true;
          return {
            id: c.id,
            code: c.code,
            name: c.name,
            continent: c.continent,
            flagUrl: c.flagUrl,
            heroImageUrl: c.heroImageUrl,
            explored: progressByCountry.has(cid),
            completed,
            stars: starsByCountry.get(cid) ?? 0,
          };
        })
        .filter((c): c is PathCountry => c !== null);

      const completedSet = new Set(
        progressRows.filter((p) => p.completed).map((p) => p.countryId),
      );
      const response: PathDetailResponse = {
        path: buildPathWithProgress(path, {
          completedCountryIds: completedSet,
          starsByCountry,
          isPremium: user.isPremium,
        }),
        countries: orderedCountries,
      };
      await cacheSet(cacheK, response, PATH_DETAIL_TTL_SECONDS);
      return reply.code(200).send({ success: true, data: response });
    },
  );
};

export default pathsRoutes;
