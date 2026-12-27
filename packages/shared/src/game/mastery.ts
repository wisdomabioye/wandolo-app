// Spaced review and mastery, both derived from the per-question answer records.

import type { Catalog } from '../schemas/catalog';
import type { ChallengeQuestion } from '../schemas/entities/challengeQuestion';
import type { AnswerRecord, ProgressState } from './state';

/** Days until a question comes round again, by box. */
const INTERVALS = [1, 3, 7, 21, 60];
/** A missed question is learned once it reaches this box. */
const LEARNED_BOX = 3;
const DAY_MS = 86_400_000;

export const isDue = (record: AnswerRecord, now: Date): boolean =>
  Date.parse(record.dueAt) <= now.getTime();

export function recordAnswer(
  previous: AnswerRecord | undefined,
  correct: boolean,
  now: Date,
): AnswerRecord {
  // Answering right again before it's due proves nothing new.
  if (previous && correct && !isDue(previous, now)) return { ...previous, lastCorrect: true };
  const box = !correct ? 0 : previous ? Math.min(previous.box + 1, INTERVALS.length - 1) : 1;
  return {
    lastCorrect: correct,
    missed: Boolean(previous?.missed) || !correct,
    box,
    dueAt: new Date(now.getTime() + INTERVALS[box]! * DAY_MS).toISOString(),
  };
}

/** Missed questions that are due, longest-waiting first. */
export function reviewQueue(
  catalog: Catalog,
  state: ProgressState,
  now: Date,
): ChallengeQuestion[] {
  const due = (q: ChallengeQuestion) => {
    const r = state.answers[q.slug];
    return Boolean(r && r.missed && r.box < LEARNED_BOX && isDue(r, now));
  };
  return catalog.questions
    .filter((q) => q.isActive && due(q))
    .sort((a, b) => state.answers[a.slug]!.dueAt.localeCompare(state.answers[b.slug]!.dueAt));
}

export interface Mastery {
  /** Questions whose latest answer was right. */
  known: number;
  total: number;
  percent: number;
}

function mastery(state: ProgressState, questions: readonly ChallengeQuestion[]): Mastery {
  const known = questions.filter((q) => state.answers[q.slug]?.lastCorrect).length;
  const total = questions.length;
  return { known, total, percent: total ? Math.floor((known / total) * 100) : 0 };
}

export function topicMastery(catalog: Catalog, state: ProgressState) {
  return catalog.taxonomy.topics.flatMap((topic) => {
    const questions = catalog.questions.filter((q) => q.isActive && q.topic === topic.slug);
    return questions.length ? [{ ...topic, ...mastery(state, questions) }] : [];
  });
}

export function countryMastery(
  catalog: Catalog,
  state: ProgressState,
  countryId: string,
): Mastery {
  return mastery(
    state,
    catalog.questions.filter((q) => q.isActive && q.countryId === countryId),
  );
}
