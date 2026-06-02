import { describe, expect, it } from 'vitest';
import { recomputeXpTotal } from './recompute';
import { XP_RULES, challengeXp } from './rules';

describe('recomputeXpTotal', () => {
  it('is 0 for an empty/new account', () => {
    expect(
      recomputeXpTotal({
        countriesExplored: 0,
        profilesCompleted: 0,
        journalSaves: 0,
        challengeScores: [],
        pathCompletions: 0,
        achievementXp: 0,
      }),
    ).toBe(0);
  });

  it('sums every source with the canonical rule values', () => {
    const total = recomputeXpTotal({
      countriesExplored: 4, // 4 * 10 = 40
      profilesCompleted: 2, // 2 * 5  = 10
      journalSaves: 3, // 3 * 3  = 9
      challengeScores: [5, 0, 3], // challengeXp(5)+challengeXp(0)+challengeXp(3)
      pathCompletions: 1, // 1 * 100 = 100
      achievementXp: 25, // 25
    });
    const challenge = challengeXp(5) + challengeXp(0) + challengeXp(3);
    expect(total).toBe(40 + 10 + 9 + challenge + 100 + 25);
  });

  it('uses challengeXp per score (NOT a stored xpEarned) — a perfect run is worth challengeXp(5)', () => {
    const base = {
      countriesExplored: 0,
      profilesCompleted: 0,
      journalSaves: 0,
      pathCompletions: 0,
      achievementXp: 0,
    };
    expect(recomputeXpTotal({ ...base, challengeScores: [5] })).toBe(challengeXp(5));
    // two attempts at the same country both count (append-only results)
    expect(recomputeXpTotal({ ...base, challengeScores: [5, 5] })).toBe(2 * challengeXp(5));
  });

  it('matches a hand-derived single-source total (explore only)', () => {
    expect(
      recomputeXpTotal({
        countriesExplored: 7,
        profilesCompleted: 0,
        journalSaves: 0,
        challengeScores: [],
        pathCompletions: 0,
        achievementXp: 0,
      }),
    ).toBe(7 * XP_RULES.exploreNewCountry);
  });
});
