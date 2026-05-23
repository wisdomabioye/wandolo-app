import { describe, it, expect } from 'vitest';
import {
  ChallengeResultSchema,
  NewChallengeResultSchema,
} from './challengeResult';

const ids = [
  'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
  'cccccccc-cccc-cccc-cccc-cccccccccccc',
  'dddddddd-dddd-dddd-dddd-dddddddddddd',
  'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee',
];

const validFull = {
  id: '11111111-2222-3333-4444-555555555555',
  userId: '22222222-2222-3333-4444-555555555555',
  countryId: '33333333-2222-3333-4444-555555555555',
  score: 4,
  totalQuestions: 5,
  timeSeconds: 120,
  xpEarned: 80,
  questionIdsSeen: ids,
  completedAt: new Date(),
};

describe('ChallengeResultSchema', () => {
  it('parses a valid row', () => {
    expect(() => ChallengeResultSchema.parse(validFull)).not.toThrow();
  });

  it('rejects negative score / xp / time', () => {
    expect(() => ChallengeResultSchema.parse({ ...validFull, score: -1 })).toThrow();
    expect(() => ChallengeResultSchema.parse({ ...validFull, xpEarned: -1 })).toThrow();
    expect(() => ChallengeResultSchema.parse({ ...validFull, timeSeconds: -1 })).toThrow();
  });

  it('rejects totalQuestions = 0', () => {
    expect(() =>
      ChallengeResultSchema.parse({
        ...validFull,
        totalQuestions: 0,
        score: 0,
        questionIdsSeen: [],
      }),
    ).toThrow();
  });

  it('rejects score > totalQuestions (cross-field refinement)', () => {
    expect(() =>
      ChallengeResultSchema.parse({ ...validFull, score: 6 }),
    ).toThrow();
  });

  it('accepts score = totalQuestions (boundary)', () => {
    expect(() =>
      ChallengeResultSchema.parse({ ...validFull, score: 5 }),
    ).not.toThrow();
  });

  it('rejects questionIdsSeen.length !== totalQuestions (cross-field refinement)', () => {
    expect(() =>
      ChallengeResultSchema.parse({
        ...validFull,
        questionIdsSeen: ids.slice(0, 3), // 3 instead of 5
      }),
    ).toThrow();
  });

  it('rejects non-uuid in questionIdsSeen', () => {
    expect(() =>
      ChallengeResultSchema.parse({
        ...validFull,
        questionIdsSeen: [...ids.slice(0, 4), 'not-a-uuid'],
      }),
    ).toThrow();
  });

  it('round-trip parse stable', () => {
    const once = ChallengeResultSchema.parse(validFull);
    expect(ChallengeResultSchema.parse(once)).toEqual(once);
  });
});

describe('NewChallengeResultSchema', () => {
  it('accepts minimal insert (omits id / completedAt)', () => {
    expect(() =>
      NewChallengeResultSchema.parse({
        userId: '22222222-2222-3333-4444-555555555555',
        countryId: '33333333-2222-3333-4444-555555555555',
        score: 5,
        totalQuestions: 5,
        timeSeconds: 60,
        xpEarned: 100,
        questionIdsSeen: ids,
      }),
    ).not.toThrow();
  });
});
