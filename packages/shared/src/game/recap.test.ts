import { describe, expect, it } from 'vitest';
import { recapYears, yearRecap } from './recap';
import { emptyProgress, type ProgressState } from './state';

const attempt = (countryCode: string, score: number, completedAt: string) => ({
  countryCode,
  score,
  totalQuestions: 5,
  timeSeconds: 30,
  xpEarned: 0,
  completedAt,
  questionSlugs: [],
  level: 'standard' as const,
});

const state: ProgressState = {
  ...emptyProgress(),
  attempts: [
    attempt('NG', 4, '2026-03-01T12:00:00.000Z'),
    attempt('NG', 5, '2026-03-02T12:00:00.000Z'),
    attempt('review', 3, '2026-03-03T12:00:00.000Z'),
    attempt('GH', 1, '2025-03-01T12:00:00.000Z'),
  ],
  places: {
    JP: { status: 'wanted', marked: { wanted: '2026-04-01T12:00:00.000Z' } },
    KE: {
      status: 'been',
      marked: { wanted: '2025-04-01T12:00:00.000Z', been: '2027-04-01T12:00:00.000Z' },
    },
  },
  puzzles: {
    '2026-05-01': { code: 'BR', flag: ['BR'], map: ['BR'] },
    '2026-05-02': { code: 'PE', flag: ['PE'], map: ['CL'] },
  },
};
const isCountry = (code: string) => code.length === 2;

describe('yearly recap', () => {
  it('lists the years with something in them', () => {
    expect(recapYears(state)).toEqual([2027, 2026, 2025]);
    expect(recapYears(emptyProgress())).toEqual([]);
  });

  it('counts only that year', () => {
    expect(yearRecap(state, 2026, isCountry)).toEqual({
      countries: ['NG', 'BR'],
      quizzes: 3,
      correct: 12,
      asked: 15,
      puzzlesPlayed: 2,
      puzzlesSolved: 1,
      places: { been: 0, wanted: 1 },
      badges: 0,
      favourite: 'NG',
    });
    // Japan's wish stays in its year after later marks elsewhere.
    expect(yearRecap(state, 2025, isCountry).places).toEqual({ been: 0, wanted: 1 });
  });

  it('counts weekly challenges as quizzes', () => {
    const weekly = {
      ...emptyProgress(),
      weekly: {
        '2026-W10': { score: 8, totalQuestions: 10, xpEarned: 0, completedAt: '2026-03-05T12:00:00.000Z' },
      },
    };
    expect(recapYears(weekly)).toEqual([2026]);
    expect(yearRecap(weekly, 2026, isCountry)).toMatchObject({ quizzes: 1, correct: 8, asked: 10 });
  });

  it('names no favourite on a tie', () => {
    const tied = {
      ...emptyProgress(),
      attempts: [
        attempt('FR', 3, '2026-03-01T12:00:00.000Z'),
        attempt('PE', 3, '2026-03-02T12:00:00.000Z'),
      ],
    };
    expect(yearRecap(tied, 2026, isCountry).favourite).toBeNull();
  });
});
