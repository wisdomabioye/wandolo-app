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
  it('accepts the full weekly question count', () => {
    const out = WeeklyChallengeSubmitRequestSchema.parse({
      answers: answers(WEEKLY_CHALLENGE_QUESTION_COUNT),
    });
    expect(out.answers).toHaveLength(WEEKLY_CHALLENGE_QUESTION_COUNT);
  });

  it('accepts a short set (thin bank degrades gracefully; the service checks the exact set)', () => {
    expect(WeeklyChallengeSubmitRequestSchema.safeParse({ answers: answers(5) }).success).toBe(true);
  });

  it('rejects empty and over-the-cap answer arrays', () => {
    expect(WeeklyChallengeSubmitRequestSchema.safeParse({ answers: answers(0) }).success).toBe(false);
    expect(
      WeeklyChallengeSubmitRequestSchema.safeParse({
        answers: answers(WEEKLY_CHALLENGE_QUESTION_COUNT + 1),
      }).success,
    ).toBe(false);
  });

  it('allows the unanswered sentinel (-1) but rejects below it', () => {
    const base = answers(WEEKLY_CHALLENGE_QUESTION_COUNT);
    base[0]!.answer = -1;
    expect(WeeklyChallengeSubmitRequestSchema.safeParse({ answers: base }).success).toBe(true);
    base[0]!.answer = -2;
    expect(WeeklyChallengeSubmitRequestSchema.safeParse({ answers: base }).success).toBe(false);
  });
});
