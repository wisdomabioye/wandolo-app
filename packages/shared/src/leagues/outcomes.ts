// End-of-week promotion/relegation resolution for a single league cohort.
// Pure + deterministic so the weekly cron is trivially testable; the DB layer
// only feeds standings in and persists the outcomes out.

import {
  LEAGUE_CONFIG,
  type LeagueConfig,
  type LeagueDivision,
  isBottomDivision,
  isTopDivision,
  promotedDivision,
  relegatedDivision,
} from './divisions';

export type LeagueMovement = 'promoted' | 'relegated' | 'stayed';

export interface LeagueStanding {
  userId: string;
  weeklyXp: number;
}

export interface LeagueOutcome {
  userId: string;
  /** 1-based rank within the cohort (1 = highest weekly XP). */
  rank: number;
  movement: LeagueMovement;
  fromDivision: LeagueDivision;
  toDivision: LeagueDivision;
}

/**
 * Rank a cohort by weekly XP (ties broken by `userId` for determinism — the
 * cron must produce the same result on re-run) and decide each member's fate:
 *   - top `promoteCount` → promoted (no-op in the top division)
 *   - bottom `relegateCount` → relegated (no-op in the bottom division)
 *   - everyone else → stayed
 *
 * Zones are clamped so they never overlap in a small cohort: promotion wins, so
 * a user is never simultaneously promoted and relegated.
 */
export function resolveWeeklyOutcomes(
  standings: readonly LeagueStanding[],
  division: LeagueDivision,
  config: LeagueConfig = LEAGUE_CONFIG,
): LeagueOutcome[] {
  const ranked = [...standings].sort(
    (a, b) => b.weeklyXp - a.weeklyXp || (a.userId < b.userId ? -1 : a.userId > b.userId ? 1 : 0),
  );
  const n = ranked.length;

  const promote = isTopDivision(division) ? 0 : Math.min(config.promoteCount, n);
  const relegateCap = isBottomDivision(division) ? 0 : config.relegateCount;
  // Never relegate someone already in the promotion zone.
  const relegate = Math.min(relegateCap, Math.max(0, n - promote));

  return ranked.map((s, i): LeagueOutcome => {
    let movement: LeagueMovement = 'stayed';
    if (i < promote) movement = 'promoted';
    else if (i >= n - relegate) movement = 'relegated';
    const toDivision =
      movement === 'promoted'
        ? promotedDivision(division)
        : movement === 'relegated'
          ? relegatedDivision(division)
          : division;
    return { userId: s.userId, rank: i + 1, movement, fromDivision: division, toDivision };
  });
}
