import { describe, expect, it } from 'vitest';
import { buildRound, verdictOf, answerMarks } from './round';

const CODES = ['AR', 'AU', 'BR', 'CA', 'CN', 'DE', 'EG', 'FR'];

describe('buildRound', () => {
  it('asks each kind, about different countries', () => {
    const round = buildRound(CODES);
    expect(round.map((q) => q.kind)).toEqual([
      'flag-to-name', 'flag-to-name', 'name-to-map', 'name-to-map', 'flag-to-map', 'flag-to-map',
    ]);
    expect(new Set(round.map((q) => q.code)).size).toBe(6);
  });

  it('offers four different names including the answer', () => {
    for (const q of buildRound(CODES).filter((x) => x.kind === 'flag-to-name')) {
      expect(new Set(q.options).size).toBe(4);
      expect(q.options).toContain(q.code);
    }
  });
});

describe('verdictOf', () => {
  const nameOf = (code: string) => ({ PE: 'Peru', BR: 'Brazil' })[code]!;
  const ask = (kind: 'flag-to-name' | 'name-to-map') => ({ kind, code: 'PE', options: [] });

  it('never calls the flag shown the picked country’s', () => {
    expect(verdictOf(ask('flag-to-name'), 'BR', nameOf)).toBe("No, that flag is Peru's.");
    expect(verdictOf(ask('name-to-map'), 'BR', nameOf)).toBe('That was Brazil. Peru is in green.');
    expect(verdictOf(ask('name-to-map'), 'PE', nameOf)).toBe('Yes, Peru');
  });
});

describe('answerMarks', () => {
  it('shows the pick, then what was right and wrong', () => {
    expect(answerMarks(null)).toEqual({});
    expect(answerMarks('BR')).toEqual({ BR: 'selected' });
    expect(answerMarks('BR', 'PE')).toEqual({ BR: 'wrong', PE: 'correct' });
    expect(answerMarks('PE', 'PE')).toEqual({ PE: 'correct' });
  });
});
