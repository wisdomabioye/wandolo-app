// Seed upsert primitives. Per build-stages/B.md §B-09.
//
// Design:
//   - Read-first compare → bucket as 'inserted' | 'updated' | 'unchanged'.
//     We don't use Drizzle's `onConflictDoUpdate` directly because it always
//     issues an UPDATE on conflict, making honest unchanged-counts impossible.
//   - Inputs reference countries by stable ISO `code` (not env-specific
//     UUIDs). Internal resolvers turn codes into ids before Zod validation
//     of the canonical schema shape.
//   - Throwing on validation/FK errors; the runner catches and accumulates.
//   - `dryRun: true` performs the same read + compare but skips the write.
//
// Concurrency caveat (documented, not handled in V1): SELECT-then-INSERT/UPDATE
// is two statements with no transaction wrapper. Concurrent seed runs against
// the same env (e.g. two CI jobs racing) could observe the row mid-write and
// either insert a duplicate (caught by UNIQUE) or update a row another seed
// just changed. In practice V1 seed scripts run sequentially per env (one
// CI job, one operator). If concurrent seeding becomes a need (Z-* multi-env
// pipelines), wrap each upsert in `db.transaction(async (tx) => ...)`.

import { eq, inArray, and } from 'drizzle-orm';
import { z } from 'zod';
import type { drizzle } from 'drizzle-orm/postgres-js';
import {
  NewCountrySchema,
  NewChallengeQuestionSchema,
  NewAchievementSchema,
  NewLearningPathSchema,
  NewDailyDiscoverySchema,
} from '@wandolo/shared';
import { countries } from '../schema/countries.js';
import { achievements } from '../schema/achievements.js';
import { challengeQuestions } from '../schema/challengeQuestions.js';
import { learningPaths } from '../schema/learningPaths.js';
import { dailyDiscoveries } from '../schema/dailyDiscoveries.js';
import * as schema from '../schema/index.js';

// ───── Types ────────────────────────────────────────────────────────────────

export type Db = ReturnType<typeof drizzle<typeof schema>>;
export type UpsertResult = 'inserted' | 'updated' | 'unchanged';
export interface UpsertOptions {
  dryRun?: boolean;
}

export interface RunSummary {
  table: string;
  inserted: number;
  updated: number;
  unchanged: number;
  errors: Array<{ index: number; key: string; message: string }>;
}

// ───── Equality helper ──────────────────────────────────────────────────────

/**
 * Order-insensitive deep equality for jsonb-stored values. Postgres jsonb
 * does NOT preserve object key order on round-trip — e.g. inserting
 * `{music, cuisine, traditions, landmarks}` may come back as
 * `{music, cuisine, landmarks, traditions}`. JSON.stringify would mark
 * these as different and break upsert idempotency, so we walk both sides.
 *
 * Arrays remain ORDER-sensitive (intentional — visit order, options order,
 * etc. are semantic). Only object keys are reordered freely.
 */
function deepEqualForJsonb(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null) return false;
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  // Without this guard, a Date and an empty {} would compare equal via the
  // object branch below (Date has no own enumerable properties → Object.keys
  // returns []). Asymmetric Date vs non-Date is always a difference.
  if (a instanceof Date || b instanceof Date) return false;
  if (Array.isArray(a) || Array.isArray(b)) {
    if (!Array.isArray(a) || !Array.isArray(b)) return false;
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i++) {
      if (!deepEqualForJsonb(a[i], b[i])) return false;
    }
    return true;
  }
  if (typeof a === 'object' && typeof b === 'object') {
    const ka = Object.keys(a as Record<string, unknown>);
    const kb = Object.keys(b as Record<string, unknown>);
    if (ka.length !== kb.length) return false;
    for (const k of ka) {
      if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
      if (!deepEqualForJsonb(
        (a as Record<string, unknown>)[k],
        (b as Record<string, unknown>)[k],
      )) return false;
    }
    return true;
  }
  return false;
}

/**
 * Deep-equal comparison for upsert diffing. Ignores stored-row keys absent
 * from input (e.g. `id`, `createdAt`, `updatedAt`). Ignores input keys whose
 * value is `undefined` — that means "not provided, use DB default" rather
 * than "set this to undefined", so it can't be a diff signal. `null` is a
 * real intent (set this column to NULL) and IS compared.
 *
 * Uses `deepEqualForJsonb` for nested objects to survive Postgres jsonb
 * key-reordering.
 */
function isUnchanged(existing: Record<string, unknown>, input: Record<string, unknown>): boolean {
  for (const k of Object.keys(input)) {
    const b = input[k];
    if (b === undefined) continue; // field not provided — DB keeps current value
    const a = existing[k];
    if (!deepEqualForJsonb(a, b)) return false;
  }
  return true;
}

// ───── Country resolvers ────────────────────────────────────────────────────

/** Resolve an ISO code to a country id. Throws if the country isn't seeded. */
export async function resolveCountryId(db: Db, code: string): Promise<string> {
  const rows = await db
    .select({ id: countries.id })
    .from(countries)
    .where(eq(countries.code, code))
    .limit(1);
  if (rows.length === 0) {
    throw new Error(`country code "${code}" not found in countries table`);
  }
  return rows[0]!.id;
}

/** Resolve a list of ISO codes to ids, preserving order. Throws on any miss. */
export async function resolveCountryIds(db: Db, codes: string[]): Promise<string[]> {
  if (codes.length === 0) return [];
  const rows = await db
    .select({ id: countries.id, code: countries.code })
    .from(countries)
    .where(inArray(countries.code, codes));
  const byCode = new Map(rows.map((r) => [r.code, r.id]));
  const missing = codes.filter((c) => !byCode.has(c));
  if (missing.length > 0) {
    throw new Error(`country code(s) not found: ${missing.join(', ')}`);
  }
  return codes.map((c) => byCode.get(c)!);
}

// ───── upsertCountry ────────────────────────────────────────────────────────

export async function upsertCountry(
  db: Db,
  input: unknown,
  opts: UpsertOptions = {},
): Promise<UpsertResult> {
  const parsed = NewCountrySchema.parse(input);
  const existing = await db
    .select()
    .from(countries)
    .where(eq(countries.code, parsed.code))
    .limit(1);

  if (existing.length === 0) {
    if (!opts.dryRun) await db.insert(countries).values(parsed);
    return 'inserted';
  }
  if (isUnchanged(existing[0]!, parsed)) return 'unchanged';
  if (!opts.dryRun) {
    await db.update(countries).set(parsed).where(eq(countries.code, parsed.code));
  }
  return 'updated';
}

// ───── upsertAchievement ────────────────────────────────────────────────────

export async function upsertAchievement(
  db: Db,
  input: unknown,
  opts: UpsertOptions = {},
): Promise<UpsertResult> {
  const parsed = NewAchievementSchema.parse(input);
  const existing = await db
    .select()
    .from(achievements)
    .where(eq(achievements.slug, parsed.slug))
    .limit(1);

  if (existing.length === 0) {
    if (!opts.dryRun) await db.insert(achievements).values(parsed);
    return 'inserted';
  }
  if (isUnchanged(existing[0]!, parsed)) return 'unchanged';
  if (!opts.dryRun) {
    await db.update(achievements).set(parsed).where(eq(achievements.slug, parsed.slug));
  }
  return 'updated';
}

// ───── upsertChallengeQuestion ──────────────────────────────────────────────

// Content shape uses `countryCode` (stable ISO) rather than env-specific
// `countryId`. We validate the content shape locally, then resolve the
// country, then re-validate against the canonical `NewChallengeQuestionSchema`
// for the final shape that goes into the DB.
export const NewChallengeQuestionContent = z
  .object({
    countryCode: z.string(),
    slug: z.string(),
    type: z.string(),
    difficulty: z.number().int().min(1).max(3),
    question: z.string(),
    imageUrl: z.string().nullish(),
    options: z.array(z.string().min(1)).min(2),
    correctIndex: z.number().int().min(0),
    explanation: z.string().nullish(),
    isActive: z.boolean().optional(),
  })
  .refine((d) => d.correctIndex < d.options.length, {
    path: ['correctIndex'],
    message: 'correctIndex must be < options.length',
  });

export async function upsertChallengeQuestion(
  db: Db,
  input: unknown,
  opts: UpsertOptions = {},
): Promise<UpsertResult> {
  const content = NewChallengeQuestionContent.parse(input);
  const countryId = await resolveCountryId(db, content.countryCode);
  // Re-validate the resolved row against the strict entity schema. This
  // catches any type-narrowing the content schema couldn't enforce
  // (e.g. `type` against the full QuestionType union).
  const resolved = NewChallengeQuestionSchema.parse({
    countryId,
    slug: content.slug,
    type: content.type,
    difficulty: content.difficulty,
    question: content.question,
    imageUrl: content.imageUrl ?? null,
    options: content.options,
    correctIndex: content.correctIndex,
    explanation: content.explanation ?? null,
    isActive: content.isActive,
  });

  const existing = await db
    .select()
    .from(challengeQuestions)
    .where(
      and(
        eq(challengeQuestions.countryId, countryId),
        eq(challengeQuestions.slug, resolved.slug),
      ),
    )
    .limit(1);

  if (existing.length === 0) {
    if (!opts.dryRun) await db.insert(challengeQuestions).values(resolved);
    return 'inserted';
  }
  if (isUnchanged(existing[0]!, resolved)) return 'unchanged';
  if (!opts.dryRun) {
    await db
      .update(challengeQuestions)
      .set(resolved)
      .where(
        and(
          eq(challengeQuestions.countryId, countryId),
          eq(challengeQuestions.slug, resolved.slug),
        ),
      );
  }
  return 'updated';
}

// ───── upsertLearningPath ───────────────────────────────────────────────────

export const NewLearningPathContent = z.object({
  slug: z.string(),
  title: z.string(),
  description: z.string(),
  coverImageUrl: z.string().nullish(),
  countryCodes: z.array(z.string()).min(1),
  estimatedMinutes: z.number().int().min(0).nullish(),
  difficulty: z.string().optional(),
  isPremium: z.boolean().optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
});

export async function upsertLearningPath(
  db: Db,
  input: unknown,
  opts: UpsertOptions = {},
): Promise<UpsertResult> {
  const content = NewLearningPathContent.parse(input);
  const countryIds = await resolveCountryIds(db, content.countryCodes);
  const resolved = NewLearningPathSchema.parse({
    slug: content.slug,
    title: content.title,
    description: content.description,
    coverImageUrl: content.coverImageUrl ?? null,
    countryIds,
    estimatedMinutes: content.estimatedMinutes ?? null,
    difficulty: content.difficulty,
    isPremium: content.isPremium,
    isActive: content.isActive,
    sortOrder: content.sortOrder,
  });

  const existing = await db
    .select()
    .from(learningPaths)
    .where(eq(learningPaths.slug, resolved.slug))
    .limit(1);

  if (existing.length === 0) {
    if (!opts.dryRun) await db.insert(learningPaths).values(resolved);
    return 'inserted';
  }
  if (isUnchanged(existing[0]!, resolved)) return 'unchanged';
  if (!opts.dryRun) {
    await db
      .update(learningPaths)
      .set(resolved)
      .where(eq(learningPaths.slug, resolved.slug));
  }
  return 'updated';
}

// ───── upsertDailyDiscovery ─────────────────────────────────────────────────

const NewDailyDiscoveryContent = z.object({
  countryCode: z.string(),
  featuredDate: z.string().date(),
  headline: z.string().nullish(),
  previewFact: z.string(),
});

export async function upsertDailyDiscovery(
  db: Db,
  input: unknown,
  opts: UpsertOptions = {},
): Promise<UpsertResult> {
  const content = NewDailyDiscoveryContent.parse(input);
  const countryId = await resolveCountryId(db, content.countryCode);
  const resolved = NewDailyDiscoverySchema.parse({
    countryId,
    featuredDate: content.featuredDate,
    headline: content.headline ?? null,
    previewFact: content.previewFact,
  });

  const existing = await db
    .select()
    .from(dailyDiscoveries)
    .where(eq(dailyDiscoveries.featuredDate, resolved.featuredDate))
    .limit(1);

  if (existing.length === 0) {
    if (!opts.dryRun) await db.insert(dailyDiscoveries).values(resolved);
    return 'inserted';
  }
  if (isUnchanged(existing[0]!, resolved)) return 'unchanged';
  if (!opts.dryRun) {
    await db
      .update(dailyDiscoveries)
      .set(resolved)
      .where(eq(dailyDiscoveries.featuredDate, resolved.featuredDate));
  }
  return 'updated';
}

// ───── Runner ───────────────────────────────────────────────────────────────

/**
 * Apply an upsert function over a list of input rows. Catches per-row errors
 * so a single bad row doesn't abort the whole table. Detects duplicate
 * natural keys in the input list and reports them as errors before writing.
 */
export async function runUpserts<T>(
  table: string,
  rows: T[],
  keyOf: (row: T) => string,
  upsert: (row: T) => Promise<UpsertResult>,
): Promise<RunSummary> {
  const summary: RunSummary = {
    table,
    inserted: 0,
    updated: 0,
    unchanged: 0,
    errors: [],
  };

  // Detect duplicate keys in content up front — last-write-wins is silently
  // wrong; surface it as an error.
  const seen = new Set<string>();
  const dupes = new Set<string>();
  for (const r of rows) {
    try {
      const k = keyOf(r);
      if (seen.has(k)) dupes.add(k);
      seen.add(k);
    } catch {
      // ignore here — Zod will fail more descriptively on parse below
    }
  }
  if (dupes.size > 0) {
    summary.errors.push({
      index: -1,
      key: '(duplicates)',
      message: `duplicate natural keys in ${table}: ${[...dupes].sort().join(', ')}`,
    });
    return summary;
  }

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!;
    let key = '(unknown)';
    try {
      key = keyOf(row);
    } catch {
      // Will surface via Zod below; key stays '(unknown)' for the error report.
    }
    try {
      const result = await upsert(row);
      summary[result]++;
    } catch (err) {
      const message = err instanceof z.ZodError
        ? err.issues.map((iss) => `${iss.path.join('.')}: ${iss.message}`).join('; ')
        : err instanceof Error
          ? err.message
          : String(err);
      summary.errors.push({ index: i, key, message });
    }
  }

  return summary;
}

/** Format a summary for human-readable CLI output. */
export function formatSummary(s: RunSummary): string {
  const lines = [
    `${s.table}: inserted=${s.inserted} updated=${s.updated} unchanged=${s.unchanged} errors=${s.errors.length}`,
  ];
  for (const e of s.errors) {
    lines.push(`  ✗ [${e.index >= 0 ? e.index : 'pre'}] ${e.key}: ${e.message}`);
  }
  return lines.join('\n');
}

