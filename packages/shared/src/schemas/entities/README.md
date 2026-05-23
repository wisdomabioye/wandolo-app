# Entity schemas — discipline notes

These Zod schemas mirror the Drizzle table definitions in
`services/api/src/db/schema/*`. Two layers of validation work together:

| Layer | What it owns | Where it lives |
|---|---|---|
| Postgres CHECK / UNIQUE / FK | Last-line defense — catches anything that bypasses Zod (raw SQL, seed scripts) | Drizzle `check(...)`, `uniqueIndex(...)`, `references(...)` calls |
| Zod `.refine()` / `.min()` / `.regex()` | User-friendly validation messages at the API boundary | Schemas in this directory |

## Structural drift is caught automatically

`services/api/src/__tests__/zod-drift.ts` runs at every `pnpm check-types`
and asserts `Equals<DrizzleType, z.infer<typeof ZodSchema>>` for every
entity. If a column is added/removed/retyped on the Drizzle side without
a matching Zod change, typecheck fails immediately.

## Refinement drift is NOT caught — it's discipline

If you add a **DB CHECK** in a Drizzle table file, you must add the matching
**Zod refinement** in the schema here (and vice versa). The drift test
doesn't catch this because refinements don't affect inferred TS types.

Examples of paired constraints already in place:

| DB CHECK | Zod equivalent | Where |
|---|---|---|
| `challenge_questions_correct_index_chk` | `.refine(d => d.correctIndex < d.options.length)` | `challengeQuestion.ts` |
| `challenge_results_score_le_total_chk` | `.refine(d => d.score <= d.totalQuestions)` | `challengeResult.ts` |
| `challenge_results_question_ids_count_chk` | `.refine(d => d.questionIdsSeen.length === d.totalQuestions)` | `challengeResult.ts` |
| `countries_code_format_chk` (DB: upper + length 2) | `z.string().regex(/^[A-Z]{2}$/)` (stricter — no digits) | `country.ts` |
| `user_progress_best_score_nonneg_chk` | `z.number().int().min(0)` | `userProgress.ts` |
| `achievements_category_chk` | `z.enum(ACHIEVEMENT_CATEGORIES)` | `achievement.ts` |

## Stricter Zod than DB is intentional — but has a read-side risk

A few fields are stricter in Zod than in the DB:
- `code` / `code3` regex `^[A-Z]{2}$` / `^[A-Z]{3}$` — DB allows digits;
  Zod doesn't (real-world ISO codes are alpha-only)
- `slug` regex `^[a-z0-9_-]+$` — DB has no format CHECK
- `journalNote` `.max(100)` — DB has no length CHECK (tunable per B.md)
- `difficultyLevel` `.min(1).max(3)` on countries — DB has no range CHECK
- `options[i]` `.min(1)` on `challenge_questions` — DB only checks array
  length, not per-element

These are deliberate: Zod is the API-facing contract, DB is the
last-line invariant. Where the constraint is tunable or stricter than the
permanent storage rule, Zod owns it alone.

**The asymmetry has a read-side failure mode:** if any path bypasses Zod
(raw SQL admin scripts, manual DB edits, third-party imports, future
ETL pipelines) and writes a value the DB accepts but Zod would reject,
every read through Zod will fail. Today the V1 row count is zero on every
table, so the risk is theoretical — but it grows the moment seeded or
admin-introduced data exists. Mitigation paths in priority order:

1. **Funnel all writes through Zod** — keep using the B-09 seed harness
   and route handlers exclusively; never insert via raw SQL in production
   without re-validating against the Zod schema first.
2. **If you must bypass Zod, tighten the DB CHECK to match.** E.g., add
   `CHECK code ~ '^[A-Z]{2}$'` to match Zod's regex. Closes the asymmetry
   permanently.
3. **For reads from suspect data sources, use `.safeParse`** and handle
   `success: false` instead of letting `.parse` throw.

## These are *entity* schemas, not *request* schemas

`z.date()` here expects an actual `Date` instance — correct for validating
data coming back from Drizzle, which returns `Date` objects for timestamp
columns. **Do NOT use these schemas to validate JSON network requests** —
JSON dates arrive as strings and `z.date()` will reject them. Per-route
request/response schemas live in `schemas/api/` and should use
`z.coerce.date()` or `z.string().datetime()` instead.

## When you add a new entity

1. Write `schemas/entities/<name>.ts` — both `XxxSchema` and `NewXxxSchema`.
2. Add exports to `schemas/entities/index.ts`.
3. Add **two** drift assertions to `services/api/src/__tests__/zod-drift.ts`
   (select + insert), plus a `void` to keep tsc happy.
4. Add `<name>.test.ts` — at minimum: parses valid, rejects invalid for each
   constrained field, round-trip stable.
5. Run `pnpm turbo run check-types lint test build --force` to verify.

If a column has a DB CHECK, double-check the Zod equivalent landed too.
