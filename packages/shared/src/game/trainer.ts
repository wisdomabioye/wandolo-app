// The flag and map trainer: what to ask next, and what the player knows. Every
// country is asked three ways, each remembered and spaced on its own.

import type { Continent } from '../enums/continent';
import { isDue } from './mastery';
import { shuffled } from './picker';
import type { AnswerRecord, ProgressState } from './state';

export const TRAINER_KINDS = ['flag-to-name', 'name-to-map', 'flag-to-map'] as const;
export type TrainerKind = (typeof TRAINER_KINDS)[number];

export const TRAINER_ROUND_SIZE = 10;
const OPTION_COUNT = 4;
const MISSED = 0;

export interface TrainerCountry {
  code: string;
  continent: Continent;
}

export interface TrainerQuestion {
  kind: TrainerKind;
  code: string;
  /** Codes to choose between; empty when the answer is tapped on the globe. */
  options: string[];
}

export const trainerKey = (code: string, kind: TrainerKind): string => `${code}:${kind}`;

const recordsOf = (state: ProgressState, code: string) =>
  TRAINER_KINDS.map((kind) => state.trainer[trainerKey(code, kind)]);

/** Right the last time, all three ways. */
export const isCountryLearned = (state: ProgressState, code: string): boolean =>
  recordsOf(state, code).every((r) => r?.lastCorrect);

export const isCountryTrained = (state: ProgressState, code: string): boolean =>
  recordsOf(state, code).some(Boolean);

export interface TrainerProgress {
  learned: number;
  /** Countries whose latest answer, some way, was wrong. */
  missed: number;
  total: number;
}

export function trainerProgress(state: ProgressState, codes: readonly string[]): TrainerProgress {
  return {
    learned: codes.filter((code) => isCountryLearned(state, code)).length,
    missed: codes.filter((code) => recordsOf(state, code).some((r) => r && !r.lastCorrect)).length,
    total: codes.length,
  };
}

/** Lower is asked sooner: missed, due again, never asked, then the rest. Among
 *  misses the latest comes first; among the others, the longest waiting. */
function urgency(record: AnswerRecord | undefined, now: Date): number {
  if (!record) return 2;
  if (!record.lastCorrect) return MISSED;
  return isDue(record, now) ? 1 : 3;
}

/** Flags nobody can tell apart at a glance. */
const SAME_FLAGS: ReadonlyArray<readonly string[]> = [
  ['ID', 'MC'],
  ['TD', 'RO'],
];

/** Whether `picked` answers a question about `code`. Asked by flag, a country's
 *  twin is as right as the country itself. */
export function isRightAnswer(kind: TrainerKind, code: string, picked: string): boolean {
  if (picked === code) return true;
  return kind !== 'name-to-map' && SAME_FLAGS.some((s) => s.includes(code) && s.includes(picked));
}

/** A round drawn from `pool`, never asking about a country twice. */
export function buildTrainerRound(
  pool: readonly TrainerCountry[],
  state: ProgressState,
  now: Date,
  random: () => number = Math.random,
): TrainerQuestion[] {
  const items = pool.flatMap((country) =>
    TRAINER_KINDS.map((kind) => {
      const record = state.trainer[trainerKey(country.code, kind)];
      return { country, kind, urgency: urgency(record, now), dueAt: record?.dueAt ?? '' };
    }),
  );
  // Shuffled first, so that equals come in any order.
  const ordered = shuffled(items, random).sort(
    (a, b) =>
      a.urgency - b.urgency ||
      (a.urgency === MISSED ? b.dueAt.localeCompare(a.dueAt) : a.dueAt.localeCompare(b.dueAt)),
  );
  const chosen = new Map<string, (typeof items)[number]>();
  for (const item of ordered) {
    if (chosen.size === TRAINER_ROUND_SIZE) break;
    if (!chosen.has(item.country.code)) chosen.set(item.country.code, item);
  }

  return shuffled([...chosen.values()], random).map(({ country, kind }) => {
    if (kind !== 'flag-to-name') return { kind, code: country.code, options: [] };
    // Neighbours in the same continent are the flags worth telling apart.
    const others = shuffled(
      pool.filter((c) => c.continent === country.continent && c.code !== country.code),
      random,
    ).slice(0, OPTION_COUNT - 1);
    return {
      kind,
      code: country.code,
      options: shuffled([country.code, ...others.map((c) => c.code)], random),
    };
  });
}
