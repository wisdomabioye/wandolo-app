// User Zod schemas — mirrors services/api/src/db/schema/users.ts.
//
// Two schemas are exported:
//   - `UserSchema`     = row shape (matches Drizzle's `$inferSelect`)
//   - `NewUserSchema`  = insert shape (matches Drizzle's `$inferInsert`):
//                        fields with DB-side defaults or auto-generated
//                        values (id, timestamps, counters, locale, tz, ...)
//                        are optional.
//
// Drift protection: see services/api/src/__tests__/zod-drift.test.ts —
// compile-time `Equals<X, Y>` assertion that fails typecheck if these
// schemas diverge from the Drizzle types. Structural drift only — refinement
// drift (CHECK constraints in DB without matching Zod refinements) is a
// discipline concern, see entities/README.md.

import { z } from 'zod';

export const UserSchema = z.object({
  id: z.string().uuid(),
  authProviderUid: z.string(),
  authProvider: z.string(),
  email: z.string().nullable(),
  username: z.string().nullable(),
  displayName: z.string().nullable(),
  avatarUrl: z.string().nullable(),
  xpTotal: z.number().int(),
  level: z.number().int(),
  streakDays: z.number().int(),
  streakLastDate: z.date().nullable(),
  isPremium: z.boolean(),
  premiumExpiresAt: z.date().nullable(),
  countriesExploredCount: z.number().int(),
  challengesCompletedCount: z.number().int(),
  perfectScoresCount: z.number().int(),
  continentsTouched: z.array(z.string()),
  locale: z.string(),
  tz: z.string(),
  createdAt: z.date(),
  updatedAt: z.date(),
  deletedAt: z.date().nullable(),
});

export type User = z.infer<typeof UserSchema>;

// Insert shape: every field with a Drizzle `.default(...)` or `.defaultRandom()`
// is optional, and nullable fields without defaults are also optional (so
// callers can omit them entirely rather than passing `null`).
export const NewUserSchema = z.object({
  id: z.string().uuid().optional(),
  authProviderUid: z.string(),
  authProvider: z.string().optional(),
  email: z.string().nullable().optional(),
  username: z.string().nullable().optional(),
  displayName: z.string().nullable().optional(),
  avatarUrl: z.string().nullable().optional(),
  xpTotal: z.number().int().optional(),
  level: z.number().int().optional(),
  streakDays: z.number().int().optional(),
  streakLastDate: z.date().nullable().optional(),
  isPremium: z.boolean().optional(),
  premiumExpiresAt: z.date().nullable().optional(),
  countriesExploredCount: z.number().int().optional(),
  challengesCompletedCount: z.number().int().optional(),
  perfectScoresCount: z.number().int().optional(),
  continentsTouched: z.array(z.string()).optional(),
  locale: z.string().optional(),
  tz: z.string().optional(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
  deletedAt: z.date().nullable().optional(),
});

export type NewUser = z.infer<typeof NewUserSchema>;
