// State of one flag-and-map round.

import { useState } from 'react';
import { buildRound } from './round';

export function useRound(codes: readonly string[]) {
  const [questions, setQuestions] = useState(() => buildRound(codes));
  const [index, setIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [outcomes, setOutcomes] = useState<boolean[]>([]);
  const question = questions[index] ?? null;

  return {
    question,
    index,
    total: questions.length,
    /** The code the player chose for this question, once they have. */
    picked,
    outcomes,
    /** Returns whether the pick was right; only the first pick counts. */
    pick(code: string): boolean | null {
      if (!question || picked) return null;
      const correct = code === question.code;
      setPicked(code);
      setOutcomes((all) => [...all, correct]);
      return correct;
    },
    next() {
      setPicked(null);
      setIndex((i) => i + 1);
    },
    restart() {
      setQuestions(buildRound(codes));
      setIndex(0);
      setPicked(null);
      setOutcomes([]);
    },
  };
}
