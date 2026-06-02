import { describe, expect, it } from 'vitest';
import {
  CHALLENGE_QUESTION_COUNT,
  ChallengeSubmitRequestSchema,
  UNANSWERED_ANSWER,
} from './challenge';

const uuid = (i: number) => `00000000-0000-4000-8000-00000000000${i}`;

/** A valid submit body whose first answer is `firstAnswer`. */
const body = (firstAnswer: number) => ({
  timeSeconds: 30,
  answers: Array.from({ length: CHALLENGE_QUESTION_COUNT }, (_, i) => ({
    questionId: uuid(i),
    answer: i === 0 ? firstAnswer : 1,
  })),
});

describe('ChallengeSubmitRequestSchema', () => {
  it('accepts a normal option index', () => {
    expect(ChallengeSubmitRequestSchema.safeParse(body(0)).success).toBe(true);
  });

  it('accepts UNANSWERED_ANSWER (-1) so a skipped/timed-out question can be reported', () => {
    expect(UNANSWERED_ANSWER).toBe(-1);
    expect(ChallengeSubmitRequestSchema.safeParse(body(UNANSWERED_ANSWER)).success).toBe(true);
  });

  it('rejects answers below the unanswered sentinel', () => {
    expect(ChallengeSubmitRequestSchema.safeParse(body(-2)).success).toBe(false);
  });
});
