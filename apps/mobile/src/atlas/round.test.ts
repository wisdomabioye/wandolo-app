import { describe, expect, it } from 'vitest';
import { verdictOf, answerMarks } from './round';

describe('verdictOf', () => {
  const nameOf = (code: string) => ({ PE: 'Peru', BR: 'Brazil' })[code]!;
  const ask = (kind: 'flag-to-name' | 'name-to-map') => ({ kind, code: 'PE', options: [] });

  it('never calls the flag shown the picked country’s', () => {
    expect(verdictOf(ask('flag-to-name'), 'BR', nameOf)).toBe("No, that flag is Peru's.");
    expect(verdictOf(ask('name-to-map'), 'BR', nameOf)).toBe('That was Brazil. Peru is in green.');
    expect(verdictOf(ask('name-to-map'), 'PE', nameOf)).toBe('Yes, Peru');
    const flags = (code: string) => ({ ID: 'Indonesia', MC: 'Monaco' })[code]!;
    expect(verdictOf({ kind: 'flag-to-map', code: 'ID', options: [] }, 'MC', flags)).toBe(
      'Yes. Monaco and Indonesia share that flag.',
    );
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
