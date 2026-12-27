import { describe, it, expect } from 'vitest';
import { ChallengeQuestionSchema } from './challengeQuestion';

const validFull = {
  id: '11111111-2222-3333-4444-555555555555',
  countryId: '22222222-2222-3333-4444-555555555555',
  slug: 'flag-1',
  type: 'multiple_choice' as const,
  difficulty: 2,
  topic: 'geography',
  status: 'draft' as const,
  question: 'What is the flag?',
  imageUrl: null,
  options: ['A', 'B', 'C', 'D'],
  correctIndex: 0,
  explanation: null,
  isActive: true,
  createdAt: new Date(),
};

describe('ChallengeQuestionSchema', () => {
  it('parses a valid row', () => {
    expect(() => ChallengeQuestionSchema.parse(validFull)).not.toThrow();
  });

  it('rejects slug with uppercase', () => {
    expect(() => ChallengeQuestionSchema.parse({ ...validFull, slug: 'Flag-1' })).toThrow();
  });

  it('rejects difficulty out of 1..5', () => {
    expect(() => ChallengeQuestionSchema.parse({ ...validFull, difficulty: 0 })).toThrow();
    expect(() => ChallengeQuestionSchema.parse({ ...validFull, difficulty: 6 })).toThrow();
  });

  it('rejects fewer than 2 options', () => {
    expect(() => ChallengeQuestionSchema.parse({ ...validFull, options: ['only'] })).toThrow();
  });

  it('rejects empty-string options (Zod min(1) per element)', () => {
    expect(() =>
      ChallengeQuestionSchema.parse({
        ...validFull,
        options: ['', 'B'],
        correctIndex: 1,
      }),
    ).toThrow();
  });

  it('rejects correctIndex past end of options (cross-field refinement)', () => {
    expect(() =>
      ChallengeQuestionSchema.parse({ ...validFull, correctIndex: 4 }),
    ).toThrow();
  });

  it('accepts boundary correctIndex = options.length - 1', () => {
    expect(() =>
      ChallengeQuestionSchema.parse({ ...validFull, correctIndex: 3 }),
    ).not.toThrow();
  });

  it('rejects unknown question type', () => {
    expect(() =>
      ChallengeQuestionSchema.parse({ ...validFull, type: 'mystery' as never }),
    ).toThrow();
  });

  it('accepts map_tap (V2 forward-compat per schema)', () => {
    expect(() =>
      ChallengeQuestionSchema.parse({
        ...validFull,
        type: 'map_tap',
        options: ['A', 'B'],
        correctIndex: 0,
      }),
    ).not.toThrow();
  });

  it('round-trip parse stable', () => {
    const once = ChallengeQuestionSchema.parse(validFull);
    expect(ChallengeQuestionSchema.parse(once)).toEqual(once);
  });
});
