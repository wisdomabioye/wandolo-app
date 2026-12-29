// Save one trainer answer and announce what it unlocked.

import { answerTrainer, type TrainerKind } from '@wandolo/shared';
import { getCatalog } from '../../content/catalog';
import { readProgress, useProgressStore } from '../../progress/store';
import { announceRewards } from '../announce-rewards';

export function useAnswerTrainer() {
  const commit = useProgressStore((s) => s.commit);
  /** Returns the XP the answer earned. */
  return (answer: { code: string; kind: TrainerKind; correct: boolean }): number => {
    const response = commit(answerTrainer(getCatalog(), readProgress(), answer, new Date()));
    announceRewards(response);
    return response.xpEarned;
  };
}
