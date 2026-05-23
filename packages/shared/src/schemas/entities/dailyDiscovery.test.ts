import { describe, it, expect } from 'vitest';
import {
  DailyDiscoverySchema,
  NewDailyDiscoverySchema,
} from './dailyDiscovery';

const validFull = {
  id: '11111111-2222-3333-4444-555555555555',
  countryId: '22222222-2222-3333-4444-555555555555',
  featuredDate: '2026-05-23',
  headline: 'Discovery: Japan',
  previewFact: 'Did you know...',
  createdAt: new Date(),
};

describe('DailyDiscoverySchema', () => {
  it('parses a valid row', () => {
    expect(() => DailyDiscoverySchema.parse(validFull)).not.toThrow();
  });

  it('rejects non-uuid countryId', () => {
    expect(() =>
      DailyDiscoverySchema.parse({ ...validFull, countryId: 'not-a-uuid' }),
    ).toThrow();
  });

  it('rejects featuredDate not in YYYY-MM-DD format', () => {
    expect(() =>
      DailyDiscoverySchema.parse({ ...validFull, featuredDate: '23/05/2026' }),
    ).toThrow();
    expect(() =>
      DailyDiscoverySchema.parse({ ...validFull, featuredDate: '2026/05/23' }),
    ).toThrow();
  });

  it('rejects missing previewFact (notNull)', () => {
    const { previewFact: _drop, ...rest } = validFull;
    expect(() => DailyDiscoverySchema.parse(rest)).toThrow();
  });

  it('accepts null headline', () => {
    expect(() =>
      DailyDiscoverySchema.parse({ ...validFull, headline: null }),
    ).not.toThrow();
  });

  it('round-trip parse stable', () => {
    const once = DailyDiscoverySchema.parse(validFull);
    expect(DailyDiscoverySchema.parse(once)).toEqual(once);
  });
});

describe('NewDailyDiscoverySchema', () => {
  it('accepts minimal insert', () => {
    expect(() =>
      NewDailyDiscoverySchema.parse({
        countryId: '22222222-2222-3333-4444-555555555555',
        featuredDate: '2026-05-23',
        previewFact: 'fact',
      }),
    ).not.toThrow();
  });
});
