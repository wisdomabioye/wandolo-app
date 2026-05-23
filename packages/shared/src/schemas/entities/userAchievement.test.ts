import { describe, it, expect } from 'vitest';
import {
  UserAchievementSchema,
  NewUserAchievementSchema,
} from './userAchievement';

describe('UserAchievementSchema', () => {
  it('parses a valid row', () => {
    expect(() =>
      UserAchievementSchema.parse({
        userId: '11111111-2222-3333-4444-555555555555',
        achievementId: '22222222-2222-3333-4444-555555555555',
        unlockedAt: new Date(),
      }),
    ).not.toThrow();
  });

  it('rejects non-uuid userId', () => {
    expect(() =>
      UserAchievementSchema.parse({
        userId: 'not-a-uuid',
        achievementId: '22222222-2222-3333-4444-555555555555',
        unlockedAt: new Date(),
      }),
    ).toThrow();
  });
});

describe('NewUserAchievementSchema', () => {
  it('accepts insert with only the two FKs', () => {
    expect(() =>
      NewUserAchievementSchema.parse({
        userId: '11111111-2222-3333-4444-555555555555',
        achievementId: '22222222-2222-3333-4444-555555555555',
      }),
    ).not.toThrow();
  });
});
