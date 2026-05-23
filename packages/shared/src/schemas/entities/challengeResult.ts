// ChallengeResult Zod schemas — mirrors
// services/api/src/db/schema/challengeResults.ts.
//
// Two cross-field refinements mirror the DB CHECKs:
//   - score <= totalQuestions
//   - questionIdsSeen.length === totalQuestions
//
// Refinements chain via .refine() so the runtime schemas are ZodEffects.
// `z.infer<typeof XxxSchema>` is unaffected — refinements don't change
// inferred TS types — which is what the drift test relies on.

import { z } from 'zod';

const baseResultShape = {
  userId: z.string().uuid(),
  countryId: z.string().uuid(),
  score: z.number().int().min(0),
  totalQuestions: z.number().int().min(1),
  timeSeconds: z.number().int().min(0),
  xpEarned: z.number().int().min(0),
  questionIdsSeen: z.array(z.string().uuid()),
};

export const ChallengeResultSchema = z
  .object({
    id: z.string().uuid(),
    ...baseResultShape,
    completedAt: z.date(),
  })
  .refine((d) => d.score <= d.totalQuestions, {
    path: ['score'],
    message: 'score must be <= totalQuestions',
  })
  .refine((d) => d.questionIdsSeen.length === d.totalQuestions, {
    path: ['questionIdsSeen'],
    message: 'questionIdsSeen.length must equal totalQuestions',
  });

export type ChallengeResult = z.infer<typeof ChallengeResultSchema>;

export const NewChallengeResultSchema = z
  .object({
    id: z.string().uuid().optional(),
    ...baseResultShape,
    completedAt: z.date().optional(),
  })
  .refine((d) => d.score <= d.totalQuestions, {
    path: ['score'],
    message: 'score must be <= totalQuestions',
  })
  .refine((d) => d.questionIdsSeen.length === d.totalQuestions, {
    path: ['questionIdsSeen'],
    message: 'questionIdsSeen.length must equal totalQuestions',
  });

export type NewChallengeResult = z.infer<typeof NewChallengeResultSchema>;
