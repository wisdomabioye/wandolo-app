import { describe, it, expect } from 'vitest';
import {
  ChallengeQuestionSchema,
  NewChallengeQuestionSchema,
} from './challengeQuestion';

const validFull = {
  id: '11111111-2222-3333-4444-555555555555',
  countryId: '22222222-2222-3333-4444-555555555555',
  slug: 'flag-1',
  type: 'multiple_choice' as const,
  difficulty: 2,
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

  it('rejects difficulty out of 1..3', () => {
    expect(() => ChallengeQuestionSchema.parse({ ...validFull, difficulty: 0 })).toThrow();
    expect(() => ChallengeQuestionSchema.parse({ ...validFull, difficulty: 4 })).toThrow();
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

describe('NewChallengeQuestionSchema', () => {
  it('accepts minimal insert', () => {
    expect(() =>
      NewChallengeQuestionSchema.parse({
        countryId: '22222222-2222-3333-4444-555555555555',
        slug: 'q-min',
        type: 'true_false',
        difficulty: 1,
        question: 'q',
        options: ['True', 'False'],
        correctIndex: 0,
      }),
    ).not.toThrow();
  });

  it('still enforces correctIndex < options.length on inserts', () => {
    expect(() =>
      NewChallengeQuestionSchema.parse({
        countryId: '22222222-2222-3333-4444-555555555555',
        slug: 'q-bad',
        type: 'true_false',
        difficulty: 1,
        question: 'q',
        options: ['True', 'False'],
        correctIndex: 2,
      }),
    ).toThrow();
  });
});
