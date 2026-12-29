// What the daily puzzle says and shows as the guesses come in.

import { isStepSolved, puzzleStage, type PuzzleRecord } from '@wandolo/shared';
import { wayTo } from './hint';
import type { AtlasCountry, CountryMark } from './types';

export interface PuzzleNames {
  nameOf: (code: string) => string;
  countryOf: (code: string) => AtlasCountry;
}

/** The line above the puzzle: what to do next, with a hint after a miss. */
export function puzzleMessage(record: PuzzleRecord, { nameOf, countryOf }: PuzzleNames): string {
  const answer = nameOf(record.code);
  const stage = puzzleStage(record);
  if (stage === 'flag') {
    const last = record.flag.at(-1);
    if (!last) return 'Whose flag is this?';
    return `Not ${nameOf(last)}. Hint: it is in ${countryOf(record.code).continent}.`;
  }
  if (stage === 'done') {
    return isStepSolved(record, 'map') ? `You found ${answer}.` : `${answer} is in green.`;
  }
  const last = record.map.at(-1);
  if (last) {
    const way = wayTo(countryOf(last).center, countryOf(record.code).center);
    return `That was ${nameOf(last)}. ${answer} is ${way} of there.`;
  }
  if (!isStepSolved(record, 'flag')) return `That flag is ${answer}’s. Now find it on the globe.`;
  const picked = record.flag.at(-1)!;
  return picked === record.code
    ? `Yes, ${answer}. Now find it on the globe.`
    : `Yes, ${nameOf(picked)} and ${answer} share that flag. Now find ${answer}.`;
}

/** The places tried on the globe, and once it is over, the right one. */
export function puzzleMarks(record: PuzzleRecord): Record<string, CountryMark> {
  const marks: Record<string, CountryMark> = {};
  for (const code of record.map) marks[code] = 'wrong';
  if (puzzleStage(record) === 'done') marks[record.code] = 'correct';
  return marks;
}
