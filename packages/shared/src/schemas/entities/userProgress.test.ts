import { describe, it, expect } from 'vitest';
import { UserProgressSchema, NewUserProgressSchema } from './userProgress';
import {
  UserProgressVisitSchema,
  NewUserProgressVisitSchema,
} from './userProgressVisit';

const validFull = {
  id: '11111111-2222-3333-4444-555555555555',
  userId: '22222222-2222-3333-4444-555555555555',
  countryId: '33333333-2222-3333-4444-555555555555',
  firstExploredAt: new Date(),
  lastVisitedAt: new Date(),
  completed: true,
  challengeAttempted: true,
  challengeBestScore: 5,
  challengeAttempts: 3,
  lastChallengeAt: new Date(),
  savedToJournal: true,
  journalNote: 'short note',
  journalSavedAt: new Date(),
  updatedAt: new Date(),
};

describe('UserProgressSchema', () => {
  it('parses a valid full row', () => {
    expect(() => UserProgressSchema.parse(validFull)).not.toThrow();
  });

  it('accepts nullable challengeBestScore = null', () => {
    expect(() =>
      UserProgressSchema.parse({ ...validFull, challengeBestScore: null }),
    ).not.toThrow();
  });

  it('rejects negative challengeBestScore', () => {
    expect(() =>
      UserProgressSchema.parse({ ...validFull, challengeBestScore: -1 }),
    ).toThrow();
  });

  it('rejects negative challengeAttempts', () => {
    expect(() =>
      UserProgressSchema.parse({ ...validFull, challengeAttempts: -1 }),
    ).toThrow();
  });

  it('rejects journalNote longer than 100 chars (Zod-owned cap)', () => {
    const tooLong = 'x'.repeat(101);
    expect(() =>
      UserProgressSchema.parse({ ...validFull, journalNote: tooLong }),
    ).toThrow();
  });

  it('accepts journalNote of exactly 100 chars (boundary)', () => {
    const ok = 'x'.repeat(100);
    expect(() =>
      UserProgressSchema.parse({ ...validFull, journalNote: ok }),
    ).not.toThrow();
  });

  it('round-trip parse stable', () => {
    const once = UserProgressSchema.parse(validFull);
    expect(UserProgressSchema.parse(once)).toEqual(once);
  });
});

describe('NewUserProgressSchema', () => {
  it('accepts minimal insert (userId + countryId only)', () => {
    expect(() =>
      NewUserProgressSchema.parse({
        userId: '11111111-2222-3333-4444-555555555555',
        countryId: '22222222-2222-3333-4444-555555555555',
      }),
    ).not.toThrow();
  });

  it('still enforces the journalNote cap', () => {
    expect(() =>
      NewUserProgressSchema.parse({
        userId: '11111111-2222-3333-4444-555555555555',
        countryId: '22222222-2222-3333-4444-555555555555',
        journalNote: 'x'.repeat(101),
      }),
    ).toThrow();
  });
});

describe('UserProgressVisitSchema', () => {
  it('parses a valid row', () => {
    expect(() =>
      UserProgressVisitSchema.parse({
        id: '11111111-2222-3333-4444-555555555555',
        userProgressId: '22222222-2222-3333-4444-555555555555',
        visitedAt: new Date(),
      }),
    ).not.toThrow();
  });

  it('insert: accepts visit with just userProgressId', () => {
    expect(() =>
      NewUserProgressVisitSchema.parse({
        userProgressId: '11111111-2222-3333-4444-555555555555',
      }),
    ).not.toThrow();
  });
});
