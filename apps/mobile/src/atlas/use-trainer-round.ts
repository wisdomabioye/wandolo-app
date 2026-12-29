// State of one trainer round. Each answer is saved as it is given.

import { useState } from 'react';
import { buildTrainerRound, isRightAnswer, type TrainerCountry } from '@wandolo/shared';
import { useAnswerTrainer } from '@/query/hooks/useAnswerTrainer';
import { readProgress } from '@/progress/store';

export function useTrainerRound(pool: readonly TrainerCountry[]) {
  const save = useAnswerTrainer();
  const draw = () => buildTrainerRound(pool, readProgress(), new Date());
  const [questions, setQuestions] = useState(draw);
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [outcomes, setOutcomes] = useState<boolean[]>([]);
  const [xpEarned, setXpEarned] = useState(0);
  const question = questions[index] ?? null;

  return {
    question,
    index,
    total: questions.length,
    /** The code the player chose for this question, once they have. */
    picked,
    outcomes,
    xpEarned,
    /** Returns whether the pick was right; only the first pick counts. */
    pick(code: string): boolean | null {
      if (!question || picked) return null;
      const correct = isRightAnswer(question.kind, question.code, code);
      setPicked(code);
      setOutcomes((all) => [...all, correct]);
      const earned = save({ code: question.code, kind: question.kind, correct });
      setXpEarned((xp) => xp + earned);
      return correct;
    },
    next() {
      setPicked(null);
      setIndex((i) => i + 1);
    },
    restart() {
      setQuestions(draw());
      setIndex(0);
      setPicked(null);
      setOutcomes([]);
      setXpEarned(0);
    },
  };
}
