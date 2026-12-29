// Today's puzzle and where the player is up to. Each guess is saved as it is
// given, so leaving the screen doesn't start it over.

import { useState } from 'react';
import {
  isPuzzleHit,
  newPuzzle,
  puzzleCountry,
  puzzleStage,
  utcDateString,
  type AtlasEntry,
} from '@wandolo/shared';
import { useAnswerPuzzle } from '@/query/hooks/useAnswerPuzzle';
import { useProgressStore } from '@/progress/store';
import { poolOf } from './scope';
import { loadWorld } from './world';

export function useDailyPuzzle(entries: ReadonlyMap<string, AtlasEntry>) {
  // Fixed while the screen is open, even past midnight.
  const [date] = useState(() => utcDateString(new Date()));
  const saved = useProgressStore((s) => s.progress.puzzles[date]);
  const save = useAnswerPuzzle();
  const codes = () => poolOf(entries, 'world', loadWorld().countries).map((e) => e.code);
  const code = saved?.code ?? puzzleCountry(codes(), date);
  // Content without the country leaves nothing to ask.
  if (!code || !entries.has(code)) return null;
  const record = saved ?? newPuzzle(code);

  return {
    date,
    record,
    stage: puzzleStage(record),
    /** Returns whether the guess was right; `null` if it did not count. */
    guess(guess: string): boolean | null {
      const step = puzzleStage(record);
      if (step === 'done' || record[step].includes(guess)) return null;
      save({ date, code, guess });
      return isPuzzleHit(step, code, guess);
    },
  };
}
