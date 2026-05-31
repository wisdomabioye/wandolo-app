import { describe, expect, it } from 'vitest';
import {
  LEAGUE_CONFIG,
  LEAGUE_DIVISIONS,
  STARTING_DIVISION,
  isBottomDivision,
  isTopDivision,
  promotedDivision,
  relegatedDivision,
} from './divisions';
import { type LeagueStanding, resolveWeeklyOutcomes } from './outcomes';

function standings(n: number): LeagueStanding[] {
  // Descending XP so user-0 is top; distinct XP avoids tie ambiguity here.
  return Array.from({ length: n }, (_, i) => ({ userId: `u${i}`, weeklyXp: (n - i) * 10 }));
}
const count = (out: { movement: string }[], m: string) => out.filter((o) => o.movement === m).length;

describe('division helpers', () => {
  it('orders lowest→highest with bronze at the bottom', () => {
    expect(LEAGUE_DIVISIONS[0]).toBe('bronze');
    expect(STARTING_DIVISION).toBe('bronze');
    expect(isBottomDivision('bronze')).toBe(true);
    expect(isTopDivision('diamond')).toBe(true);
  });
  it('promotes/relegates by one tier and clamps at the ends', () => {
    expect(promotedDivision('bronze')).toBe('silver');
    expect(relegatedDivision('silver')).toBe('bronze');
    expect(promotedDivision('diamond')).toBe('diamond'); // top stays
    expect(relegatedDivision('bronze')).toBe('bronze'); // bottom stays
  });
});

describe('resolveWeeklyOutcomes', () => {
  it('promotes the top N, relegates the bottom M, rest stay (full cohort)', () => {
    const out = resolveWeeklyOutcomes(standings(LEAGUE_CONFIG.cohortSize), 'gold');
    expect(count(out, 'promoted')).toBe(LEAGUE_CONFIG.promoteCount);
    expect(count(out, 'relegated')).toBe(LEAGUE_CONFIG.relegateCount);
    expect(count(out, 'stayed')).toBe(
      LEAGUE_CONFIG.cohortSize - LEAGUE_CONFIG.promoteCount - LEAGUE_CONFIG.relegateCount,
    );
    // top promotes to sapphire, bottom relegates to silver
    expect(out[0]!.toDivision).toBe('sapphire');
    expect(out.at(-1)!.toDivision).toBe('silver');
  });

  it('ranks by weekly XP descending and assigns 1-based ranks', () => {
    const out = resolveWeeklyOutcomes(
      [
        { userId: 'low', weeklyXp: 1 },
        { userId: 'high', weeklyXp: 100 },
        { userId: 'mid', weeklyXp: 50 },
      ],
      'gold',
    );
    expect(out.map((o) => o.userId)).toEqual(['high', 'mid', 'low']);
    expect(out.map((o) => o.rank)).toEqual([1, 2, 3]);
  });

  it('breaks XP ties deterministically by userId', () => {
    const a = resolveWeeklyOutcomes(
      [
        { userId: 'b', weeklyXp: 10 },
        { userId: 'a', weeklyXp: 10 },
      ],
      'gold',
    );
    const b = resolveWeeklyOutcomes(
      [
        { userId: 'a', weeklyXp: 10 },
        { userId: 'b', weeklyXp: 10 },
      ],
      'gold',
    );
    expect(a.map((o) => o.userId)).toEqual(['a', 'b']);
    expect(a.map((o) => o.userId)).toEqual(b.map((o) => o.userId)); // input order irrelevant
  });

  it('never promotes from the top division (diamond)', () => {
    const out = resolveWeeklyOutcomes(standings(LEAGUE_CONFIG.cohortSize), 'diamond');
    expect(count(out, 'promoted')).toBe(0);
    expect(count(out, 'relegated')).toBe(LEAGUE_CONFIG.relegateCount);
    expect(out.every((o) => o.toDivision !== undefined)).toBe(true);
  });

  it('never relegates from the bottom division (bronze)', () => {
    const out = resolveWeeklyOutcomes(standings(LEAGUE_CONFIG.cohortSize), 'bronze');
    expect(count(out, 'relegated')).toBe(0);
    expect(count(out, 'promoted')).toBe(LEAGUE_CONFIG.promoteCount);
  });

  it('clamps overlapping zones in a small cohort — no user is both promoted and relegated', () => {
    // 5 < promote(7)+relegate(5): promotion wins, relegation fills the rest.
    const out = resolveWeeklyOutcomes(standings(5), 'gold');
    expect(count(out, 'promoted')).toBe(5); // min(7, 5)
    expect(count(out, 'relegated')).toBe(0); // max(0, 5-5)
    expect(out.every((o) => o.movement === 'promoted')).toBe(true);
  });

  it('handles a cohort that fits promote but only partial relegate', () => {
    const out = resolveWeeklyOutcomes(standings(9), 'gold'); // 7 promote, 2 relegate
    expect(count(out, 'promoted')).toBe(7);
    expect(count(out, 'relegated')).toBe(2);
    expect(count(out, 'stayed')).toBe(0);
  });

  it('returns [] for an empty cohort', () => {
    expect(resolveWeeklyOutcomes([], 'gold')).toEqual([]);
  });

  it('a lone member stays (or promotes) but is never relegated below themselves', () => {
    const goldSolo = resolveWeeklyOutcomes(standings(1), 'gold');
    expect(goldSolo[0]!.movement).toBe('promoted'); // min(7,1)=1 promote
    const bronzeSolo = resolveWeeklyOutcomes(standings(1), 'bronze');
    expect(bronzeSolo[0]!.movement).toBe('promoted'); // bronze can promote
  });

  it('honors a custom config (param is overridable, not just the literal default)', () => {
    const cfg = { cohortSize: 10, promoteCount: 2, relegateCount: 2 };
    const out = resolveWeeklyOutcomes(standings(6), 'gold', cfg);
    expect(count(out, 'promoted')).toBe(2);
    expect(count(out, 'relegated')).toBe(2);
    expect(count(out, 'stayed')).toBe(2);
  });
});
