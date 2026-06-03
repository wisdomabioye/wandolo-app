// POST /progress/journal — toggle save / note on an existing user_progress row.
// GET  /progress/journal — paginated list of the user's saved countries.
// Per K-01 + K-02.
//
// XP rule (per `07-GAM §2`): +3 the first time a country is saved. Note edits
// on an already-saved country award nothing. Re-saving after a remove also
// counts as "first time" again — keeps the rule trivial to reason about and
// matches user expectations ("I lost the +3 the moment I removed it").
//
// Cache invalidation post-toggle:
//   - All country-detail aliases (the overlay carries `savedToJournal`).
//   - Progress stats (XP/level may have changed).

import type { FastifyPluginAsync } from 'fastify';
import { and, eq, sql, isNotNull, isNull, desc } from 'drizzle-orm';
import {
  type JournalListResponse,
  type JournalToggleResponse,
  JournalToggleRequestSchema,
  type PaginatedList,
  PaginationQuerySchema,
  PROGRESS_PATHS,
  XP_RULES,
  calculateLevel,
  levelUpResult,
} from '@wandolo/shared';
import { cacheDelete } from '../../cache.js';
import { db } from '../../db/client.js';
import { countries } from '../../db/schema/countries.js';
import { userProgress } from '../../db/schema/userProgress.js';
import { users } from '../../db/schema/users.js';
import { AppError } from '../../plugins/errorHandler.js';
import { validateBody, validateQuery } from '../../plugins/validateBody.js';
import {
  achievementsListCacheKey,
  countryDetailCacheAliases,
  progressStatsCacheKey,
} from '../../services/cacheKeys.js';
import { trackEvent } from '../../services/analytics.js';
import { buildCountryLookup } from '../../services/countryLookup.js';
import { toCountrySummary } from '../../services/countrySummary.js';
import { recordXpForLeaderboard } from '../../services/leaderboard.js';
import { logXpAward } from '../../services/forensicLog.js';
import { recordLeagueXp } from '../../services/leagues.js';

const journalRoutes: FastifyPluginAsync = async (fastify) => {
  // ── POST /progress/journal ────────────────────────────────────────────
  fastify.post(
    PROGRESS_PATHS.journal,
    { preHandler: fastify.authenticate },
    async (req, reply) => {
      const body = validateBody(req.body, JournalToggleRequestSchema);
      const userId = req.user!.id;
      const now = new Date();

      const lookup = buildCountryLookup(body.countryId);
      if (!lookup) {
        throw new AppError('NOT_FOUND', `Country '${body.countryId}' not found.`);
      }

      const txOutcome = await db().transaction(async (tx) => {
        const country = (
          await tx.select().from(countries).where(and(lookup, eq(countries.isActive, true))).limit(1)
        )[0];
        if (!country) {
          throw new AppError('NOT_FOUND', `Country '${body.countryId}' not found.`);
        }
        const existing = (
          await tx
            .select()
            .from(userProgress)
            .where(
              and(
                eq(userProgress.userId, userId),
                eq(userProgress.countryId, country.id),
              ),
            )
            .limit(1)
        )[0];
        if (!existing) {
          throw new AppError(
            'VALIDATION_ERROR',
            'Explore the country before saving it to your journal.',
            'countryId',
          );
        }
        const user = (
          // Reject a merged/deleted account's token (merged anon = soft-deleted).
          await tx
            .select()
            .from(users)
            .where(and(eq(users.id, userId), isNull(users.deletedAt)))
            .limit(1)
        )[0];
        if (!user) {
          throw new AppError('AUTH_REQUIRED', 'User no longer exists.');
        }

        // Determine the patch + whether to award XP. XP is awarded only the
        // FIRST time a country is ever saved (when `journalSavedAt` is still
        // null) — re-saving after a remove must NOT re-award (XP-farming loop).
        // `journalSavedAt` is therefore kept on removal as an immutable marker.
        const removing = body.remove === true;
        const becomingSaved = !removing && !existing.savedToJournal;

        let progressRow: typeof userProgress.$inferSelect;
        if (removing) {
          const [updated] = await tx
            .update(userProgress)
            .set({
              savedToJournal: false,
              journalNote: null,
              // journalSavedAt deliberately NOT cleared (first-ever-saved marker).
            })
            .where(eq(userProgress.id, existing.id))
            .returning();
          progressRow = updated!;
        } else {
          const [updated] = await tx
            .update(userProgress)
            .set({
              savedToJournal: true,
              // `note: undefined` → leave existing note alone. `note: null` → clear.
              journalNote:
                body.note === undefined ? existing.journalNote : body.note,
              journalSavedAt: existing.journalSavedAt ?? now,
            })
            .where(eq(userProgress.id, existing.id))
            .returning();
          progressRow = updated!;
        }

        const xpEarned =
          becomingSaved && existing.journalSavedAt === null ? XP_RULES.saveToJournal : 0;
        const xpBefore = user.xpTotal;
        const xpAfter = xpBefore + xpEarned;
        if (xpEarned > 0) {
          await tx
            .update(users)
            .set({ xpTotal: xpAfter, level: calculateLevel(xpAfter) })
            .where(eq(users.id, userId));
        }
        const { leveledUp, newLevel } = levelUpResult(xpBefore, xpAfter);

        const response: JournalToggleResponse = {
          progress: progressRow,
          xpEarned,
          newXpTotal: xpAfter,
          newLevel,
          leveledUp,
        };
        return { response, country };
      });

      const { country } = txOutcome;
      // Only record actual grants — a journal toggle is 0 XP on every removal and
      // every re-save, and logging +0 "awards" would dilute the forensic trail.
      if (txOutcome.response.xpEarned > 0) {
        logXpAward(req.log, {
          userId,
          source: 'journal',
          amount: txOutcome.response.xpEarned,
          newTotal: txOutcome.response.newXpTotal,
        });
      }
      await Promise.all([
        ...countryDetailCacheAliases(country, userId).map((k) => cacheDelete(k)),
        cacheDelete(progressStatsCacheKey(userId)),
        cacheDelete(achievementsListCacheKey(userId)),
        recordXpForLeaderboard({
          userId,
          xpTotal: txOutcome.response.newXpTotal,
          authProvider: req.user!.authProvider,
        }),
        // Leagues — true weekly XP (the +XP for a first-time save; 0 → no-op).
        recordLeagueXp({
          userId,
          xpDelta: txOutcome.response.xpEarned,
          authProvider: req.user!.authProvider,
        }),
      ]);

      // Analytics (O-05/O-06). Distinguish save vs remove.
      const wasRemoval = body.remove === true;
      trackEvent(req, wasRemoval ? 'journal_removed' : 'journal_saved', {
        countryId: country.id,
      });
      if (txOutcome.response.xpEarned > 0) {
        trackEvent(req, 'xp_earned', {
          amount: txOutcome.response.xpEarned,
          source: 'journal_save',
        });
      }
      if (txOutcome.response.leveledUp) {
        trackEvent(req, 'level_up', { newLevel: txOutcome.response.newLevel });
      }

      return reply.code(200).send({ success: true, data: txOutcome.response });
    },
  );

  // ── GET /progress/journal ─────────────────────────────────────────────
  fastify.get(
    PROGRESS_PATHS.journal,
    { preHandler: fastify.authenticate },
    async (req, reply) => {
      const { page, limit } = validateQuery(req.query, PaginationQuerySchema);
      const userId = req.user!.id;
      const offset = (page - 1) * limit;

      const where = and(
        eq(userProgress.userId, userId),
        eq(userProgress.savedToJournal, true),
        // Defensive: filter rows where the note column made the save explicit
        // before V1 added the `savedToJournal` boolean. Harmless for fresh data.
        isNotNull(userProgress.journalSavedAt),
      );

      const [rows, totalRows] = await Promise.all([
        db()
          .select({ progress: userProgress, country: countries })
          .from(userProgress)
          .innerJoin(countries, eq(countries.id, userProgress.countryId))
          .where(where)
          .orderBy(desc(userProgress.journalSavedAt))
          .limit(limit)
          .offset(offset),
        db()
          .select({ count: sql<number>`count(*)::int` })
          .from(userProgress)
          .where(where),
      ]);

      const items: JournalListResponse['items'] = rows.map((r) => ({
        progress: r.progress,
        country: toCountrySummary(r.country),
      }));
      const total = totalRows[0]?.count ?? 0;
      const response: PaginatedList<JournalListResponse['items'][number]> = {
        items,
        total,
        page,
        limit,
        hasMore: offset + items.length < total,
      };
      return reply.code(200).send({ success: true, data: response });
    },
  );
};

export default journalRoutes;
