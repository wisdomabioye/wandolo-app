import { describe, expect, it } from 'vitest';
import { hashDateString, pickDailyCountry, utcDateString } from './dailyPicker.js';

describe('hashDateString', () => {
  it('is deterministic', () => {
    expect(hashDateString('2026-05-23')).toBe(hashDateString('2026-05-23'));
  });

  it('different dates → different hashes (probabilistic; sample check)', () => {
    expect(hashDateString('2026-05-23')).not.toBe(hashDateString('2026-05-24'));
  });
});

describe('pickDailyCountry', () => {
  const pool = Array.from({ length: 50 }, (_, i) => ({ id: `c${i}`, name: `C${i}` }));

  it('same date + same pool → same pick', () => {
    expect(pickDailyCountry('2026-05-23', pool)).toEqual(
      pickDailyCountry('2026-05-23', pool),
    );
  });

  it('different dates → typically different picks (sample run)', () => {
    const picks = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const d = `2026-05-${String(i + 1).padStart(2, '0')}`;
      const p = pickDailyCountry(d, pool);
      if (p) picks.add(p.id);
    }
    // With a 50-element pool and 30 draws, we expect well above 5 distinct picks.
    expect(picks.size).toBeGreaterThan(5);
  });

  it('returns null on empty pool', () => {
    expect(pickDailyCountry('2026-05-23', [])).toBeNull();
  });

  it('single-element pool always returns that element', () => {
    const single = [{ id: 'only', name: 'Only' }];
    expect(pickDailyCountry('2026-05-23', single)).toEqual(single[0]);
    expect(pickDailyCountry('2099-01-01', single)).toEqual(single[0]);
  });
});

describe('utcDateString', () => {
  it('formats YYYY-MM-DD in UTC', () => {
    expect(utcDateString(new Date('2026-05-23T03:00:00Z'))).toBe('2026-05-23');
    expect(utcDateString(new Date('2026-05-23T23:59:59Z'))).toBe('2026-05-23');
  });
});
