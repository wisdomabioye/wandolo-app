// XP + level rules. Per `07-GAMIFICATION §2 / §3`.

import { describe, expect, it } from 'vitest';
import {
  XP_RULES,
  WEEKLY_CHALLENGE_BY_SCORE,
  challengeXp,
  weeklyChallengeXp,
  streakBonusXp,
  LEVEL_TABLE,
  MAX_LEVEL,
  calculateLevel,
  levelUpResult,
  titleForLevel,
} from './index';

describe('XP_RULES', () => {
  it('matches the spec table', () => {
    expect(XP_RULES.exploreNewCountry).toBe(10);
    expect(XP_RULES.completeCountryProfile).toBe(5);
    expect(XP_RULES.dailyLogin).toBe(5);
    expect(XP_RULES.saveToJournal).toBe(3);
    expect(XP_RULES.completeLearningPath).toBe(100);
  });
});

describe('challengeXp', () => {
  it.each([
    [0, 10],
    [1, 10],
    [2, 20],
    [3, 20],
    [4, 25],
    [5, 30],
  ])('correct=%i → %i XP', (correct, expected) => {
    expect(challengeXp(correct)).toBe(expected);
  });

  it('clamps out-of-range values', () => {
    expect(challengeXp(-3)).toBe(10);
    expect(challengeXp(99)).toBe(30);
    expect(challengeXp(3.7)).toBe(20);
  });
});

describe('weeklyChallengeXp', () => {
  it('scales monotonically across the full 0..10 set (every question matters)', () => {
    // The bug this guards: scores 5..10 must NOT all collapse to one value.
    expect(weeklyChallengeXp(5)).toBe(35); // half ≈ a perfect country challenge (+a bit)
    expect(weeklyChallengeXp(10)).toBe(60); // perfect week ≈ 2x a country challenge
    for (let n = 1; n <= 10; n++) {
      expect(weeklyChallengeXp(n)).toBeGreaterThan(weeklyChallengeXp(n - 1));
    }
  });

  it('matches the table and clamps out-of-range values', () => {
    expect(weeklyChallengeXp(0)).toBe(WEEKLY_CHALLENGE_BY_SCORE[0]);
    expect(weeklyChallengeXp(-3)).toBe(WEEKLY_CHALLENGE_BY_SCORE[0]);
    expect(weeklyChallengeXp(99)).toBe(WEEKLY_CHALLENGE_BY_SCORE[10]);
    expect(weeklyChallengeXp(6.9)).toBe(WEEKLY_CHALLENGE_BY_SCORE[6]);
  });

  it('covers exactly the weekly question count + 1', () => {
    expect(WEEKLY_CHALLENGE_BY_SCORE).toHaveLength(10 + 1);
  });
});

describe('streakBonusXp', () => {
  it.each([
    [0, 0],
    [2, 0],
    [3, 2],
    [6, 2],
    [7, 5],
    [29, 5],
    [30, 10],
    [365, 10],
  ])('streak=%i → +%i', (days, expected) => {
    expect(streakBonusXp(days)).toBe(expected);
  });
});

describe('calculateLevel', () => {
  it.each([
    [0, 1],
    [99, 1],
    [100, 2],
    [249, 2],
    [250, 3],
    [800, 5],
    [17299, 19],
    [17300, 20],
    [99999, 20],
  ])('xp=%i → lvl %i', (xp, expected) => {
    expect(calculateLevel(xp)).toBe(expected);
  });

  it('treats negative XP as Lvl 1', () => {
    expect(calculateLevel(-50)).toBe(1);
  });
});

describe('levelUpResult', () => {
  it('detects a single boundary crossing', () => {
    expect(levelUpResult(95, 110)).toEqual({
      leveledUp: true,
      previousLevel: 1,
      newLevel: 2,
    });
  });

  it('detects multi-level jumps', () => {
    const result = levelUpResult(0, 800);
    expect(result.leveledUp).toBe(true);
    expect(result.previousLevel).toBe(1);
    expect(result.newLevel).toBe(5);
  });

  it('no-op when same level', () => {
    expect(levelUpResult(120, 150)).toEqual({
      leveledUp: false,
      previousLevel: 2,
      newLevel: 2,
    });
  });
});

describe('titleForLevel', () => {
  it('returns spec titles', () => {
    expect(titleForLevel(1)).toBe('Curious Traveler');
    expect(titleForLevel(5)).toBe('Globe Trotter');
    expect(titleForLevel(9)).toBe('World Explorer');
    expect(titleForLevel(13)).toBe('Geography Master');
    expect(titleForLevel(17)).toBe('Atlas Legend');
  });

  it('clamps to bounds', () => {
    expect(titleForLevel(0)).toBe(LEVEL_TABLE[0]!.title);
    expect(titleForLevel(MAX_LEVEL + 50)).toBe(LEVEL_TABLE[MAX_LEVEL - 1]!.title);
  });
});
