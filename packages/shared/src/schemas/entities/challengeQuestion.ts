// ChallengeQuestion Zod schemas — mirrors
// services/api/src/db/schema/challengeQuestions.ts.
//
// Cross-field refinement (correctIndex < options.length) mirrors the DB CHECK
// of the same name. Both layers exist because seed scripts can bypass Zod
// but never bypass the DB CHECK, and API requests can bypass the DB CHECK
// (in the sense of being rejected with a Zod-friendly message) but never
// Zod. Defense in depth.
//
// `slug` regex `^[a-z0-9_-]+$` is stricter than DB (no DB-level format
// CHECK by design — see B-06 review).

import { z } from 'zod';
import { ALL_QUESTION_TYPES } from '../../enums/question-type';

const baseQuestionShape = {
  type: z.enum(ALL_QUESTION_TYPES),
  difficulty: z.number().int().min(1).max(3),
  question: z.string(),
  // Each option must be a non-empty string. The DB CHECK only enforces the
  // array length (>= 2); the per-element check is Zod-side only.
  options: z.array(z.string().min(1)).min(2),
  correctIndex: z.number().int().min(0),
};

export const ChallengeQuestionSchema = z
  .object({
    id: z.string().uuid(),
    countryId: z.string().uuid(),
    slug: z.string().regex(/^[a-z0-9_-]+$/),
    ...baseQuestionShape,
    imageUrl: z.string().nullable(),
    explanation: z.string().nullable(),
    isActive: z.boolean(),
    createdAt: z.date(),
  })
  .refine((d) => d.correctIndex < d.options.length, {
    path: ['correctIndex'],
    message: 'correctIndex must be < options.length',
  });

export type ChallengeQuestion = z.infer<typeof ChallengeQuestionSchema>;

export const NewChallengeQuestionSchema = z
  .object({
    id: z.string().uuid().optional(),
    countryId: z.string().uuid(),
    slug: z.string().regex(/^[a-z0-9_-]+$/),
    ...baseQuestionShape,
    imageUrl: z.string().nullish(),
    explanation: z.string().nullish(),
    isActive: z.boolean().optional(),
    createdAt: z.date().optional(),
  })
  .refine((d) => d.correctIndex < d.options.length, {
    path: ['correctIndex'],
    message: 'correctIndex must be < options.length',
  });

export type NewChallengeQuestion = z.infer<typeof NewChallengeQuestionSchema>;
