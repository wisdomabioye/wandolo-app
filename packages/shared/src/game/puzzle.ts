// The daily puzzle: one country a day, the same for everyone. Name it from its
// flag, then find it on the globe, with a few tries at each.

import { pickDaily } from './picker';
import type { PuzzleRecord } from './state';
import { isRightAnswer } from './trainer';

export const PUZZLE_TRIES = 3;
export const PUZZLE_STEPS = ['flag', 'map'] as const;
export type PuzzleStep = (typeof PUZZLE_STEPS)[number];
export type PuzzleStage = PuzzleStep | 'done';

/** The country of the UTC day `date` (YYYY-MM-DD). `null` without countries. */
export function puzzleCountry(codes: readonly string[], date: string): string | null {
  const countries = codes.map((code) => ({ code }));
  return pickDaily(countries, new Date(`${date}T00:00:00Z`), 'puzzle')?.code ?? null;
}

export const newPuzzle = (code: string): PuzzleRecord => ({ code, flag: [], map: [] });

/** Whether `guess` is right for one step of a puzzle about `code`. */
export const isPuzzleHit = (step: PuzzleStep, code: string, guess: string): boolean =>
  isRightAnswer(step === 'flag' ? 'flag-to-name' : 'name-to-map', code, guess);

export const isStepSolved = (record: PuzzleRecord, step: PuzzleStep): boolean =>
  record[step].some((guess) => isPuzzleHit(step, record.code, guess));

export const isPuzzleSolved = (record: PuzzleRecord): boolean =>
  PUZZLE_STEPS.every((step) => isStepSolved(record, step));

export const isStepOver = (record: PuzzleRecord, step: PuzzleStep): boolean =>
  isStepSolved(record, step) || record[step].length >= PUZZLE_TRIES;

export const puzzleStage = (record: PuzzleRecord): PuzzleStage =>
  PUZZLE_STEPS.find((step) => !isStepOver(record, step)) ?? 'done';

/** One entry per try: right, wrong, or `null` where there was none. */
export const puzzleOutcomes = (record: PuzzleRecord, step: PuzzleStep): (boolean | null)[] =>
  Array.from({ length: PUZZLE_TRIES }, (_, i) => {
    const guess = record[step][i];
    return guess === undefined ? null : isPuzzleHit(step, record.code, guess);
  });

const SQUARES = { right: '🟩', wrong: '🟥', unused: '⬜' };
const ICONS: Record<PuzzleStep, string> = { flag: '🚩', map: '🌍' };

/** A result to send to friends: how it went, never which country it was. */
export function puzzleShareText(date: string, record: PuzzleRecord): string {
  const rows = PUZZLE_STEPS.map((step) => {
    const squares = puzzleOutcomes(record, step).map(
      (o) => SQUARES[o === null ? 'unused' : o ? 'right' : 'wrong'],
    );
    return `${ICONS[step]} ${squares.join('')}`;
  });
  return [`Wandolo daily puzzle ${date}`, ...rows].join('\n');
}
