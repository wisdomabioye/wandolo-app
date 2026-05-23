// UserProgress Zod schemas — mirrors services/api/src/db/schema/userProgress.ts.
// Stricter than DB on `journalNote` (100-char cap is Zod-owned per B.md §B-04
// — DB doesn't CHECK it because it's a tunable product parameter).

import { z } from 'zod';

export const UserProgressSchema = z.object({
  id: z.string().uuid(),
  userId: z.string().uuid(),
  countryId: z.string().uuid(),
  firstExploredAt: z.date(),
  lastVisitedAt: z.date(),
  completed: z.boolean(),
  challengeAttempted: z.boolean(),
  challengeBestScore: z.number().int().min(0).nullable(),
  challengeAttempts: z.number().int().min(0),
  lastChallengeAt: z.date().nullable(),
  savedToJournal: z.boolean(),
  journalNote: z.string().max(100).nullable(),
  journalSavedAt: z.date().nullable(),
  updatedAt: z.date(),
});

export type UserProgress = z.infer<typeof UserProgressSchema>;

export const NewUserProgressSchema = z.object({
  id: z.string().uuid().optional(),
  userId: z.string().uuid(),
  countryId: z.string().uuid(),
  firstExploredAt: z.date().optional(),
  lastVisitedAt: z.date().optional(),
  completed: z.boolean().optional(),
  challengeAttempted: z.boolean().optional(),
  challengeBestScore: z.number().int().min(0).nullish(),
  challengeAttempts: z.number().int().min(0).optional(),
  lastChallengeAt: z.date().nullish(),
  savedToJournal: z.boolean().optional(),
  journalNote: z.string().max(100).nullish(),
  journalSavedAt: z.date().nullish(),
  updatedAt: z.date().optional(),
});

export type NewUserProgress = z.infer<typeof NewUserProgressSchema>;
