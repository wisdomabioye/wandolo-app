// A year of the player's geography, told from the records that carry a date.
// Years are the player's own, except for the daily puzzle, which runs on UTC.

import { isPuzzleSolved } from './puzzle';
import type { PlaceStatus, ProgressState } from './state';
import { clearLeader } from './tally';

export interface YearRecap {
  /** Countries explored for the first time, quizzed on or solved in a puzzle. */
  countries: string[];
  quizzes: number;
  /** Right answers and questions asked, over those quizzes. */
  correct: number;
  asked: number;
  puzzlesPlayed: number;
  /** Puzzles with both the flag and the map step solved. */
  puzzlesSolved: number;
  places: Record<PlaceStatus, number>;
  badges: number;
  /** The country quizzed on more than any other. */
  favourite: string | null;
}

const yearOf = (iso: string) => new Date(iso).getFullYear();
const puzzleYear = (date: string) => Number(date.slice(0, 4));

/** Every finished quiz, the weekly challenges included. */
const quizzesOf = (state: ProgressState) => [...state.attempts, ...Object.values(state.weekly)];

/** The years with something to tell, the latest first. */
export function recapYears(state: ProgressState): number[] {
  const dates = [
    ...Object.values(state.countries).map((c) => c.firstExploredAt),
    ...quizzesOf(state).map((q) => q.completedAt),
    ...Object.values(state.places).flatMap((p) => Object.values(p.marked)),
    ...Object.values(state.achievements),
  ];
  const years = [...dates.map(yearOf), ...Object.keys(state.puzzles).map(puzzleYear)];
  return [...new Set(years)].sort((a, b) => b - a);
}

/** `isCountry` turns down quiz sessions that aren't about one country. */
export function yearRecap(
  state: ProgressState,
  year: number,
  isCountry: (code: string) => boolean,
): YearRecap {
  const inYear = (iso: string) => yearOf(iso) === year;
  const quizzes = quizzesOf(state).filter((q) => inYear(q.completedAt));
  const puzzles = Object.entries(state.puzzles)
    .filter(([date]) => puzzleYear(date) === year)
    .map(([, record]) => record);
  const solved = puzzles.filter(isPuzzleSolved);
  const marked = (status: PlaceStatus) =>
    Object.values(state.places).filter((p) => {
      const at = p.marked[status];
      return at !== undefined && inYear(at);
    }).length;

  const plays = new Map<string, number>();
  // Weekly challenges aren't about one country.
  for (const { countryCode, completedAt } of state.attempts) {
    if (!inYear(completedAt)) continue;
    if (isCountry(countryCode)) plays.set(countryCode, (plays.get(countryCode) ?? 0) + 1);
  }
  const explored = Object.entries(state.countries)
    .filter(([, c]) => inYear(c.firstExploredAt))
    .map(([code]) => code);
  const countries = new Set([...explored, ...plays.keys(), ...solved.map((r) => r.code)]);

  return {
    countries: [...countries].filter(isCountry),
    quizzes: quizzes.length,
    correct: quizzes.reduce((sum, q) => sum + q.score, 0),
    asked: quizzes.reduce((sum, q) => sum + q.totalQuestions, 0),
    puzzlesPlayed: puzzles.length,
    puzzlesSolved: solved.length,
    places: { been: marked('been'), wanted: marked('wanted') },
    badges: Object.values(state.achievements).filter(inYear).length,
    favourite: clearLeader(plays),
  };
}
