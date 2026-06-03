import { describe, expect, it } from 'vitest';
import {
  WEEKLY_CHALLENGE_QUESTION_COUNT,
  WeeklyChallengeSubmitRequestSchema,
} from './weekly-challenge';

function answers(n: number) {
  return Array.from({ length: n }, (_, i) => ({
    questionId: `00000000-0000-0000-0000-${String(i).padStart(12, '0')}`,
    answer: 0,
  }));
}

describe('WeeklyChallengeSubmitRequestSchema', () => {
  it('accepts exactly the weekly question count', () => {
    const out = WeeklyChallengeSubmitRequestSchema.parse({
      answers: answers(WEEKLY_CHALLENGE_QUESTION_COUNT),
      timeSeconds: 40,
    });
    expect(out.answers).toHaveLength(WEEKLY_CHALLENGE_QUESTION_COUNT);
  });

  it('rejects the wrong number of answers', () => {
    expect(
      WeeklyChallengeSubmitRequestSchema.safeParse({ answers: answers(5), timeSeconds: 10 }).success,
    ).toBe(false);
  });

  it('allows the unanswered sentinel (-1) but rejects below it', () => {
    const base = answers(WEEKLY_CHALLENGE_QUESTION_COUNT);
    base[0]!.answer = -1;
    expect(WeeklyChallengeSubmitRequestSchema.safeParse({ answers: base, timeSeconds: 10 }).success).toBe(true);
    base[0]!.answer = -2;
    expect(WeeklyChallengeSubmitRequestSchema.safeParse({ answers: base, timeSeconds: 10 }).success).toBe(false);
  });
});
