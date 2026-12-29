// A short flag-and-map round.

import type { CountryMark } from './types';

export type RoundKind = 'flag-to-name' | 'name-to-map' | 'flag-to-map';

export interface RoundQuestion {
  kind: RoundKind;
  code: string;
  /** Codes to choose between; empty when the answer is tapped on the globe. */
  options: string[];
}

const KINDS: readonly RoundKind[] = ['flag-to-name', 'name-to-map', 'flag-to-map'];
const OPTION_COUNT = 4;

export function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** `perKind` questions of each kind, never asking about a country twice. */
export function buildRound(
  codes: readonly string[],
  perKind = 2,
  random: () => number = Math.random,
): RoundQuestion[] {
  const answers = shuffled(codes, random).slice(0, KINDS.length * perKind);
  return answers.map((code, i) => {
    const kind = KINDS[Math.floor(i / perKind)]!;
    if (kind !== 'flag-to-name') return { kind, code, options: [] };
    const others = shuffled(codes.filter((c) => c !== code), random).slice(0, OPTION_COUNT - 1);
    return { kind, code, options: shuffled([code, ...others], random) };
  });
}

/** What to say once a question is answered. */
export function verdictOf(
  question: RoundQuestion,
  picked: string,
  nameOf: (code: string) => string,
): string {
  const answer = nameOf(question.code);
  if (picked === question.code) return `Yes, ${answer}`;
  if (question.kind === 'flag-to-name') return `No, that flag is ${answer}'s.`;
  return `That was ${nameOf(picked)}. ${answer} is in green.`;
}

/** What to highlight on the globe: the player's pick, and once the answer is
 *  known, the right country and whether the pick was wrong. */
export function answerMarks(picked: string | null, answer?: string): Record<string, CountryMark> {
  const marks: Record<string, CountryMark> = {};
  if (picked) marks[picked] = answer ? 'wrong' : 'selected';
  if (answer) marks[answer] = 'correct';
  return marks;
}
