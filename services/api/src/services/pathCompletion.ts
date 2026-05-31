// L-04 — Detect path completions and award +100 XP.
//
// Called from `routes/progress/explore.ts` after the tx commits. Runs OUTSIDE
// the explore transaction so a path-XP DB hiccup doesn't roll back the
// user's exploration. The composite PK on `path_completions(userId, pathId)`
// makes the INSERT idempotent — even if this runs twice for the same path,
// only one row + one XP grant lands.

import { and, eq, inArray, sql } from 'drizzle-orm';
import { XP_RULES, calculateLevel } from '@wandolo/shared';
import { db } from '../db/client.js';
import { learningPaths } from '../db/schema/learningPaths.js';
import { pathCompletions } from '../db/schema/pathCompletions.js';
import { userProgress } from '../db/schema/userProgress.js';
import { users } from '../db/schema/users.js';

export interface PathCompletionAward {
  pathId: string;
  pathSlug: string;
  xpAwarded: number;
}

/** Returns each path the user just completed for the first time. */
export async function awardPathCompletions(
  userId: string,
  completedCountryId: string,
): Promise<PathCompletionAward[]> {
  const client = db();

  // 1. Active paths that include this country.
  // jsonb `?` operator checks for the string presence in the array.
  // Drizzle doesn't expose `?` directly; emit via sql.raw equivalent below.
  // Simpler approach: pull all active paths and filter in JS — V1 V1 has
  // ~1 path so this is cheaper than a custom SQL operator.
  const activePaths = await client
    .select()
    .from(learningPaths)
    .where(eq(learningPaths.isActive, true));
  const candidatePaths = activePaths.filter((p) =>
    (p.countryIds ?? []).includes(completedCountryId),
  );
  if (candidatePaths.length === 0) return [];

  // 2. For each candidate, check if EVERY country is now completed.
  const newlyCompleted: PathCompletionAward[] = [];
  for (const path of candidatePaths) {
    const countryIds = path.countryIds ?? [];
    if (countryIds.length === 0) continue;
    const completedRows = await client
      .select({ countryId: userProgress.countryId })
      .from(userProgress)
      .where(
        and(
          eq(userProgress.userId, userId),
          eq(userProgress.completed, true),
          inArray(userProgress.countryId, countryIds),
        ),
      );
    if (completedRows.length < countryIds.length) continue;

    // 3. INSERT the completion and award XP in ONE transaction so a partial
    // failure can't leave a completion row without its XP. The composite PK +
    // onConflictDoNothing lets concurrent callers race harmlessly — only the
    // caller whose insert returned a row also bumps XP. The XP increment is
    // expressed as `xp_total = xp_total + N` so two paths completing at the
    // same instant can't lose updates via read-modify-write.
    const awarded = await client.transaction(async (tx) => {
      const inserted = await tx
        .insert(pathCompletions)
        .values({ userId, pathId: path.id })
        .onConflictDoNothing()
        .returning({ pathId: pathCompletions.pathId });
      if (inserted.length === 0) return false;

      const reward = XP_RULES.completeLearningPath;
      const updated = await tx
        .update(users)
        .set({ xpTotal: sql`${users.xpTotal} + ${reward}` })
        .where(eq(users.id, userId))
        .returning({ xpTotal: users.xpTotal });
      const newXp = updated[0]?.xpTotal;
      if (newXp !== undefined) {
        await tx
          .update(users)
          .set({ level: calculateLevel(newXp) })
          .where(eq(users.id, userId));
      }
      return true;
    });
    if (!awarded) continue;

    newlyCompleted.push({
      pathId: path.id,
      pathSlug: path.slug,
      xpAwarded: XP_RULES.completeLearningPath,
    });
  }
  return newlyCompleted;
}
