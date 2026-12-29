// Save one puzzle guess and announce what it unlocked.

import { answerPuzzle } from '@wandolo/shared';
import { getCatalog } from '../../content/catalog';
import { readProgress, useProgressStore } from '../../progress/store';
import { announceRewards } from '../announce-rewards';

export function useAnswerPuzzle() {
  const commit = useProgressStore((s) => s.commit);
  return (answer: { date: string; code: string; guess: string }): void => {
    announceRewards(commit(answerPuzzle(getCatalog(), readProgress(), answer, new Date())));
  };
}
