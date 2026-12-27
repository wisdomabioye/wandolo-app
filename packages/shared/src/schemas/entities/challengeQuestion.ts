import { z } from 'zod';
import { QUESTION_TYPES, type QuestionType } from '../../enums/question-type';

export const MAX_DIFFICULTY = 5;

/** For these, `correctIndex` points at an option. The others encode the answer. */
export const isPickOne = (type: QuestionType): boolean =>
  type !== 'put_in_order' && type !== 'map_tap';

export const ChallengeQuestionSchema = z
  .object({
    id: z.string().uuid(),
    countryId: z.string().uuid(),
    slug: z.string().regex(/^[a-z0-9_-]+$/),
    type: z.enum(QUESTION_TYPES),
    /** A slug from the catalog's taxonomy. */
    topic: z.string(),
    tags: z.array(z.string()).default([]),
    difficulty: z.number().int().min(1).max(MAX_DIFFICULTY),
    status: z.enum(['draft', 'reviewed']),
    question: z.string(),
    /** Empty for `map_tap`. */
    options: z.array(z.string().min(1)),
    correctIndex: z.number().int().min(0),
    imageUrl: z.string().nullable(),
    explanation: z.string().nullable(),
    source: z.string().nullish(),
    /** The fact this question tests. */
    factId: z.string().nullish(),
    isActive: z.boolean(),
    createdAt: z.date(),
  })
  .refine((q) => !isPickOne(q.type) || (q.options.length >= 2 && q.correctIndex < q.options.length), {
    path: ['correctIndex'],
    message: 'a pick-one question needs 2+ options and a correctIndex among them',
  });

export type ChallengeQuestion = z.infer<typeof ChallengeQuestionSchema>;
