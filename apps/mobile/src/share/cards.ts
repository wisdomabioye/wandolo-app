// What each shareable card says. A card is data here; `ShareCard` draws it.

import {
  countOf,
  isPuzzleSolved,
  type PuzzleRecord,
  type YearRecap,
} from '@wandolo/shared';
import { markAll } from '@/atlas/marks';
import type { CountryMark } from '@/atlas/types';

export interface CardContent {
  /** What kind of card it is. */
  eyebrow: string;
  headline: string;
  caption?: string;
  /** Countries to light on a world map. */
  marks?: Readonly<Record<string, CountryMark>>;
  /** What the map's colours mean. */
  legend?: readonly { mark: CountryMark; label: string }[];
  /** A day's tries, shown without giving the answer away. */
  puzzle?: PuzzleRecord;
}

const countries = (n: number) => countOf(n, 'country', 'countries');

export function quizCard({
  title,
  score,
  total,
  code,
}: {
  title: string;
  score: number;
  total: number;
  /** The country quizzed on, if it was about one. */
  code?: string;
}): CardContent {
  return {
    eyebrow: 'Quiz',
    headline: `${score}/${total}`,
    caption: title,
    ...(code ? { marks: markAll([code], 'selected') } : {}),
  };
}

export const puzzleCard = (date: string, record: PuzzleRecord): CardContent => ({
  eyebrow: `Daily puzzle · ${date}`,
  headline: isPuzzleSolved(record) ? 'Solved it' : 'Not this time',
  puzzle: record,
});

export const yearCard = (year: number, recap: YearRecap): CardContent => ({
  eyebrow: `My ${year} in geography`,
  headline: countries(recap.countries.length),
  caption: `${countOf(recap.quizzes, 'quiz', 'quizzes')} · ${countOf(recap.puzzlesSolved, 'puzzle')} solved`,
  marks: markAll(recap.countries, 'selected'),
});

export function mapCard({
  been,
  wanted,
  percent,
}: {
  been: readonly string[];
  wanted: readonly string[];
  /** Share of the world been to. */
  percent: number;
}): CardContent {
  return {
    eyebrow: 'My map',
    headline: been.length ? `${percent}% of the world` : 'Where I’m going',
    caption: [
      been.length ? `${countries(been.length)} visited` : null,
      wanted.length ? `${countries(wanted.length)} to see` : null,
    ]
      .filter(Boolean)
      .join(' · '),
    marks: { ...markAll(wanted, 'wanted'), ...markAll(been, 'been') },
    legend: [
      ...(been.length ? [{ mark: 'been' as const, label: 'Been' }] : []),
      ...(wanted.length ? [{ mark: 'wanted' as const, label: 'Want to go' }] : []),
    ],
  };
}

export const badgeCard = (badge: { title: string; description: string }): CardContent => ({
  eyebrow: 'Badge unlocked',
  headline: badge.title,
  caption: badge.description,
});
