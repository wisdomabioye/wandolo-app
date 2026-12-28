import { describe, expect, it } from 'vitest';
import { LOOKUP_ROWS, LOOKUP_WIDTH, buildLookup } from './lookup';
import { DARK_ATLAS, countryPaint } from './palette';

const texel = (bytes: Uint8Array, column: number, row: number) =>
  [...bytes.slice((row * LOOKUP_WIDTH + column) * 4, (row * LOOKUP_WIDTH + column) * 4 + 4)];

describe('buildLookup', () => {
  it('keeps the sea empty and puts each country in the column of its id', () => {
    const bytes = buildLookup([{ fill: '#102030', rim: '#FFFFFF', rimStrength: 1 }]);
    expect(bytes).toHaveLength(LOOKUP_WIDTH * LOOKUP_ROWS * 4);
    expect(texel(bytes, 0, 0)).toEqual([0, 0, 0, 0]);
    expect(texel(bytes, 1, 0)).toEqual([16, 32, 48, 255]);
    expect(texel(bytes, 1, 1)).toEqual([255, 255, 255, 255]);
    expect(texel(bytes, 1, 2)).toEqual([255, 0, 0, 255]);
  });
});

describe('countryPaint', () => {
  it('tells the states apart and lets a mark win', () => {
    const fills = (['unseen', 'seen', 'mastered'] as const).map(
      (state) => countryPaint(DARK_ATLAS, 'Africa', state).fill,
    );
    expect(new Set(fills).size).toBe(3);
    expect(countryPaint(DARK_ATLAS, 'Africa', 'mastered', 'wrong').fill).toBe(DARK_ATLAS.marks.wrong);
  });
});
