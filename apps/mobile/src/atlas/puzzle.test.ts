import { newPuzzle } from '@wandolo/shared';
import { describe, expect, it } from 'vitest';
import { directionTo, wayTo } from './hint';
import { puzzleMarks, puzzleMessage } from './puzzle';
import { loadWorld } from './world';

const names = {
  nameOf: (code: string) => loadWorld().countries.get(code)!.name,
  countryOf: (code: string) => loadWorld().countries.get(code)!,
};
const puzzle = (flag: string[] = [], map: string[] = []) => ({ ...newPuzzle('NG'), flag, map });

describe('hints', () => {
  it('points the way round the globe', () => {
    expect(directionTo([0, 0], [0, 10])).toBe('north');
    expect(directionTo([0, 0], [-10, 0])).toBe('west');
    expect(directionTo([175, 0], [-175, 0])).toBe('east');
  });

  it('gives the distance in round hundreds', () => {
    expect(wayTo([0, 0], [10, 0])).toBe('about 1,100 km east');
    expect(wayTo([0, 0], [0.5, 0])).toBe('under 100 km east');
  });
});

describe('daily puzzle wording', () => {
  it('hints at the continent after a wrong flag guess', () => {
    expect(puzzleMessage(puzzle(), names)).toBe('Whose flag is this?');
    expect(puzzleMessage(puzzle(['JP']), names)).toBe('Not Japan. Hint: it is in Africa.');
  });

  it('names the country once the flag step is over', () => {
    expect(puzzleMessage(puzzle(['NG']), names)).toMatch(/^Yes, Nigeria\./);
    expect(puzzleMessage(puzzle(['JP', 'EG', 'KE']), names)).toMatch(/^That flag is Nigeria’s\./);
  });

  it('says which way to go after a wrong place', () => {
    expect(puzzleMessage(puzzle(['NG'], ['EG']), names)).toMatch(
      /^That was Egypt\. Nigeria is about [\d,]+ km south-west of there\.$/,
    );
  });

  it('shows the right country only at the end', () => {
    expect(puzzleMarks(puzzle(['NG'], ['EG']))).toEqual({ EG: 'wrong' });
    expect(puzzleMarks(puzzle(['NG'], ['EG', 'NG']))).toEqual({ EG: 'wrong', NG: 'correct' });
  });
});
