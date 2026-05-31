// League divisions + config (Duolingo-style weekly competitive ladder, per the
// gamification deepening). Lowest → highest; array index IS the rank, so
// promotion/relegation is index ±1. These are the only knobs to tune.

export const LEAGUE_DIVISIONS = ['bronze', 'silver', 'gold', 'sapphire', 'diamond'] as const;
export type LeagueDivision = (typeof LEAGUE_DIVISIONS)[number];

/** The division everyone starts in. */
export const STARTING_DIVISION: LeagueDivision = 'bronze';

export interface LeagueConfig {
  /** Target users per weekly cohort. */
  cohortSize: number;
  /** Top N of a cohort promote to the next division at week end. */
  promoteCount: number;
  /** Bottom N of a cohort relegate to the previous division at week end. */
  relegateCount: number;
}

// Not `as const` — the values must stay assignable to `LeagueConfig` (number
// fields) so the cron can override them (e.g. per-division tuning) and tests
// can exercise the clamp with smaller cohorts.
export const LEAGUE_CONFIG: LeagueConfig = {
  cohortSize: 30,
  promoteCount: 7,
  relegateCount: 5,
};

export function divisionIndex(d: LeagueDivision): number {
  return LEAGUE_DIVISIONS.indexOf(d);
}
export function isTopDivision(d: LeagueDivision): boolean {
  return divisionIndex(d) === LEAGUE_DIVISIONS.length - 1;
}
export function isBottomDivision(d: LeagueDivision): boolean {
  return divisionIndex(d) === 0;
}
/** Next division up, or the same division if already at the top. */
export function promotedDivision(d: LeagueDivision): LeagueDivision {
  return isTopDivision(d) ? d : LEAGUE_DIVISIONS[divisionIndex(d) + 1]!;
}
/** Next division down, or the same division if already at the bottom. */
export function relegatedDivision(d: LeagueDivision): LeagueDivision {
  return isBottomDivision(d) ? d : LEAGUE_DIVISIONS[divisionIndex(d) - 1]!;
}
