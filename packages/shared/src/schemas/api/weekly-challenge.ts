// Weekly challenge (Phase W). A single rotating quiz shared by everyone for the
// ISO week — questions are picked DETERMINISTICALLY from the bank by week id, so
// no new content is authored and the server can re-derive the exact set to
// score + anti-cheat without a cache. One scoring attempt per user per week.

import { z } from 'zod';
import { MAX_STARS } from '../../xp/stars';
import {
  ChallengeAnswerResultSchema,
  ChallengeQuestionPublicSchema,
  UNANSWERED_ANSWER,
} from './challenge';

export const WEEKLY_CHALLENGE_PATHS = {
  current: '/weekly-challenge',
  submit: '/weekly-challenge/submit',
} as const;

export const WEEKLY_CHALLENGE_QUESTION_COUNT = 10;
/** Generous window — the weekly quiz is longer than a country challenge. */
export const WEEKLY_CHALLENGE_TIME_LIMIT_SECONDS = 120;

/** A user's completed result for a given week. */
export const WeeklyChallengeResultSchema = z.object({
  weekId: z.string(),
  score: z.number().int().min(0),
  totalQuestions: z.number().int().min(0),
  stars: z.number().int().min(0).max(MAX_STARS),
  xpEarned: z.number().int().min(0),
  completedAt: z.string(),
});
export type WeeklyChallengeResult = z.infer<typeof WeeklyChallengeResultSchema>;

export const WeeklyChallengeResponseSchema = z.object({
  weekId: z.string(),
  questions: z.array(ChallengeQuestionPublicSchema).length(WEEKLY_CHALLENGE_QUESTION_COUNT),
  /** Non-null once the caller has completed this week's challenge. */
  result: WeeklyChallengeResultSchema.nullable(),
});
export type WeeklyChallengeResponse = z.infer<typeof WeeklyChallengeResponseSchema>;

export const WeeklyChallengeSubmitRequestSchema = z.object({
  answers: z
    .array(
      z.object({
        questionId: z.string().uuid(),
        answer: z.number().int().min(UNANSWERED_ANSWER),
      }),
    )
    .length(WEEKLY_CHALLENGE_QUESTION_COUNT),
  timeSeconds: z.number().int().min(0).max(WEEKLY_CHALLENGE_TIME_LIMIT_SECONDS * 2),
});
export type WeeklyChallengeSubmitRequest = z.infer<typeof WeeklyChallengeSubmitRequestSchema>;

export const WeeklyChallengeSubmitResponseSchema = z.object({
  score: z.number().int().min(0).max(WEEKLY_CHALLENGE_QUESTION_COUNT),
  totalQuestions: z.literal(WEEKLY_CHALLENGE_QUESTION_COUNT),
  stars: z.number().int().min(0).max(MAX_STARS),
  xpEarned: z.number().int().min(0),
  newXpTotal: z.number().int().min(0),
  newLevel: z.number().int().min(1),
  leveledUp: z.boolean(),
  results: z.array(ChallengeAnswerResultSchema).length(WEEKLY_CHALLENGE_QUESTION_COUNT),
});
export type WeeklyChallengeSubmitResponse = z.infer<typeof WeeklyChallengeSubmitResponseSchema>;
