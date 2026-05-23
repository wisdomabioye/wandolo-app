import { describe, it, expect } from 'vitest';
import { LearningPathSchema, NewLearningPathSchema } from './learningPath';

const cid = '11111111-2222-3333-4444-555555555555';
const validFull = {
  id: '22222222-2222-3333-4444-555555555555',
  slug: 'asia-101',
  title: 'Asia 101',
  description: 'An intro path',
  coverImageUrl: null,
  countryIds: [cid],
  estimatedMinutes: 60,
  difficulty: 'beginner' as const,
  isPremium: false,
  isActive: true,
  sortOrder: 0,
  createdAt: new Date(),
};

describe('LearningPathSchema', () => {
  it('parses a valid row', () => {
    expect(() => LearningPathSchema.parse(validFull)).not.toThrow();
  });

  it('rejects empty countryIds (Zod .min(1) mirrors DB CHECK)', () => {
    expect(() =>
      LearningPathSchema.parse({ ...validFull, countryIds: [] }),
    ).toThrow();
  });

  it('rejects non-uuid in countryIds', () => {
    expect(() =>
      LearningPathSchema.parse({ ...validFull, countryIds: ['not-a-uuid'] }),
    ).toThrow();
  });

  it('rejects unknown difficulty', () => {
    expect(() =>
      LearningPathSchema.parse({ ...validFull, difficulty: 'expert' as never }),
    ).toThrow();
  });

  it('rejects negative estimatedMinutes', () => {
    expect(() =>
      LearningPathSchema.parse({ ...validFull, estimatedMinutes: -1 }),
    ).toThrow();
  });

  it('accepts estimatedMinutes = 0 (boundary)', () => {
    expect(() =>
      LearningPathSchema.parse({ ...validFull, estimatedMinutes: 0 }),
    ).not.toThrow();
  });

  it('rejects slug with uppercase', () => {
    expect(() =>
      LearningPathSchema.parse({ ...validFull, slug: 'Asia-101' }),
    ).toThrow();
  });

  it('round-trip parse stable', () => {
    const once = LearningPathSchema.parse(validFull);
    expect(LearningPathSchema.parse(once)).toEqual(once);
  });
});

describe('NewLearningPathSchema', () => {
  it('accepts minimal insert', () => {
    expect(() =>
      NewLearningPathSchema.parse({
        slug: 'minimal',
        title: 'Minimal',
        description: 'd',
        countryIds: [cid],
      }),
    ).not.toThrow();
  });
});
