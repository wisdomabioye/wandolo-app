// /countries/:id/challenge request + response schemas. Per H-01 + H-02.

import { z } from 'zod';
import { ALL_QUESTION_TYPES } from '../../enums/question-type';
import { AchievementSchema } from '../entities/achievement';
import { MAX_STARS } from '../../xp/stars';

export const CHALLENGE_PATHS = {
  /** Fastify route; `:id` resolves to UUID OR ISO-2 OR ISO-3 server-side. */
  get: '/countries/:id/challenge',
  submit: '/countries/:id/challenge/submit',
} as const;

/** Fixed challenge duration. `05-FEATURES-V1 §F5`. */
export const CHALLENGE_TIME_LIMIT_SECONDS = 60;

/** Number of questions returned per challenge. */
export const CHALLENGE_QUESTION_COUNT = 5;

/** Sentinel `answer` for a question the user never answered (e.g. the timer ran
 *  out). It's a valid index in the submit schema but matches no `correctIndex`
 *  (which is always >= 0), so the server scores it INCORRECT — never as option 0. */
export const UNANSWERED_ANSWER = -1;

/** Public projection of a challenge question — `correctIndex` deliberately
 *  omitted (server-only). H-01 enforces this at the API boundary. */
export const ChallengeQuestionPublicSchema = z.object({
  id: z.string().uuid(),
  countryId: z.string().uuid(),
  slug: z.string(),
  type: z.enum(ALL_QUESTION_TYPES),
  difficulty: z.number().int().min(1).max(3),
  question: z.string(),
  options: z.array(z.string().min(1)).min(2),
  imageUrl: z.string().nullable(),
  explanation: z.string().nullable(),
});
export type ChallengeQuestionPublic = z.infer<typeof ChallengeQuestionPublicSchema>;

// ─── GET /countries/:id/challenge ──────────────────────────────────────────

export const ChallengeResponseSchema = z.object({
  countryId: z.string().uuid(),
  countryName: z.string(),
  questions: z.array(ChallengeQuestionPublicSchema).length(CHALLENGE_QUESTION_COUNT),
  timeLimit: z.literal(CHALLENGE_TIME_LIMIT_SECONDS),
});
export type ChallengeResponse = z.infer<typeof ChallengeResponseSchema>;

// ─── POST /countries/:id/challenge/submit ─────────────────────────────────

export const ChallengeSubmitRequestSchema = z.object({
  /** Per-question answers in the same order returned by GET. Each `answer`
   *  is the index of the chosen option (the only shape across all V1
   *  question types). */
  answers: z
    .array(
      z.object({
        questionId: z.string().uuid(),
        // `UNANSWERED_ANSWER` (-1) allowed so a skipped/timed-out question can be
        // reported honestly and scored wrong, instead of being coerced to 0.
        answer: z.number().int().min(UNANSWERED_ANSWER),
      }),
    )
    .length(CHALLENGE_QUESTION_COUNT),
  timeSeconds: z.number().int().min(0).max(CHALLENGE_TIME_LIMIT_SECONDS * 2),
});
export type ChallengeSubmitRequest = z.infer<typeof ChallengeSubmitRequestSchema>;

export const ChallengeAnswerResultSchema = z.object({
  questionId: z.string().uuid(),
  correct: z.boolean(),
  correctAnswer: z.number().int().min(0),
});
export type ChallengeAnswerResult = z.infer<typeof ChallengeAnswerResultSchema>;

export const ChallengeSubmitResponseSchema = z.object({
  score: z.number().int().min(0).max(CHALLENGE_QUESTION_COUNT),
  totalQuestions: z.literal(CHALLENGE_QUESTION_COUNT),
  /** Stars earned this attempt (0–3) — derived from `score`. */
  stars: z.number().int().min(0).max(MAX_STARS),
  xpEarned: z.number().int().min(0),
  newXpTotal: z.number().int().min(0),
  newLevel: z.number().int().min(1),
  leveledUp: z.boolean(),
  unlockedAchievements: z.array(AchievementSchema),
  results: z.array(ChallengeAnswerResultSchema).length(CHALLENGE_QUESTION_COUNT),
});
export type ChallengeSubmitResponse = z.infer<typeof ChallengeSubmitResponseSchema>;
