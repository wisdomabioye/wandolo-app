// What a trainer round says and shows once a question is answered.

import { isRightAnswer, type TrainerQuestion } from '@wandolo/shared';
import type { CountryMark } from './types';

/** What to say once a question is answered. */
export function verdictOf(
  question: TrainerQuestion,
  picked: string,
  nameOf: (code: string) => string,
): string {
  const answer = nameOf(question.code);
  if (picked === question.code) return `Yes, ${answer}`;
  if (isRightAnswer(question.kind, question.code, picked)) {
    return `Yes. ${nameOf(picked)} and ${answer} share that flag.`;
  }
  if (question.kind === 'flag-to-name') return `No, that flag is ${answer}'s.`;
  return `That was ${nameOf(picked)}. ${answer} is in green.`;
}

/** What to highlight on the globe: the player's pick, and once the answer is
 *  known, the right country and whether the pick was wrong. */
export function answerMarks(
  picked: string | null,
  answer?: string,
  right = picked === answer,
): Record<string, CountryMark> {
  const marks: Record<string, CountryMark> = {};
  if (picked) marks[picked] = !answer ? 'selected' : right ? 'correct' : 'wrong';
  if (answer) marks[answer] = 'correct';
  return marks;
}
