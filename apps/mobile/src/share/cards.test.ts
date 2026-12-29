import { describe, expect, it } from 'vitest';
import { mapCard, puzzleCard, quizCard } from './cards';

describe('cards', () => {
  it('lights the quizzed country, when there is one', () => {
    expect(quizCard({ title: 'Brazil', score: 4, total: 5, code: 'BR' }).marks).toEqual({
      BR: 'selected',
    });
    expect(quizCard({ title: 'History', score: 4, total: 5 }).marks).toBeUndefined();
  });

  it('never gives the puzzle’s answer away', () => {
    const card = puzzleCard('2026-05-01', { code: 'BR', flag: ['BR'], map: ['BR'] });
    expect(card.headline).toBe('Solved it');
    expect(card.marks).toBeUndefined();
    expect([card.eyebrow, card.headline, card.caption].join(' ')).not.toMatch(/BR|Brazil/);
  });

  it('tells a map by what is on it', () => {
    const map = mapCard({ been: ['NG'], wanted: ['JP', 'PE'], percent: 1 });
    expect(map.headline).toBe('1% of the world');
    expect(map.caption).toBe('1 country visited · 2 countries to see');
    expect(map.marks).toEqual({ NG: 'been', JP: 'wanted', PE: 'wanted' });
    expect(mapCard({ been: [], wanted: ['JP'], percent: 0 })).toMatchObject({
      headline: 'Where I’m going',
      caption: '1 country to see',
      legend: [{ mark: 'wanted', label: 'Want to go' }],
    });
  });
});
