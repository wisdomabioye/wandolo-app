import { describe, expect, it } from 'vitest';
import { MAX_STARS, starsForScore } from './stars';

describe('starsForScore', () => {
  it('awards 3 stars for a perfect score', () => {
    expect(starsForScore(5, 5)).toBe(3);
    expect(MAX_STARS).toBe(3);
  });
  it('awards 2 stars for exactly one wrong', () => {
    expect(starsForScore(4, 5)).toBe(2);
  });
  it('awards 1 star for any other passing score', () => {
    expect(starsForScore(1, 5)).toBe(1);
    expect(starsForScore(3, 5)).toBe(1);
  });
  it('awards 0 stars for a zero score', () => {
    expect(starsForScore(0, 5)).toBe(0);
  });
  it('is total-agnostic (one-wrong = 2 stars at any total)', () => {
    expect(starsForScore(10, 10)).toBe(3);
    expect(starsForScore(9, 10)).toBe(2);
    expect(starsForScore(2, 10)).toBe(1);
    expect(starsForScore(3, 3)).toBe(3);
    expect(starsForScore(2, 3)).toBe(2);
  });
  it('handles degenerate inputs defensively', () => {
    expect(starsForScore(0, 0)).toBe(0);
    expect(starsForScore(-1, 5)).toBe(0);
    expect(starsForScore(7, 5)).toBe(3);
  });
});
