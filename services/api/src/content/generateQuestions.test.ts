import { describe, expect, it } from 'vitest';
import { CONTINENTS, TOUCHABLE_CONTINENTS } from '@wandolo/shared';
import { NewChallengeQuestionContent } from '../db/seed/utils.js';
import {
  generateAllQuestions,
  generateCountryQuestions,
  type GenCountry,
} from './generateQuestions.js';

function country(over: Partial<GenCountry> & { code: string; name: string }): GenCountry {
  return {
    capital: `${over.name} City`,
    continent: 'Africa',
    currencies: [{ name: `${over.name} dollar` }], // unique per country
    languages: [`${over.name}ish`], // unique per country
    flagUrl: `https://flagcdn.com/${over.code.toLowerCase()}.svg`,
    ...over,
  };
}

const POOL: GenCountry[] = [
  country({ code: 'NG', name: 'Nigeria', continent: 'Africa' }),
  country({ code: 'JP', name: 'Japan', continent: 'Asia' }),
  country({ code: 'FR', name: 'France', continent: 'Europe' }),
  country({ code: 'BR', name: 'Brazil', continent: 'South America' }),
  country({ code: 'US', name: 'United States', continent: 'North America' }),
];
const NG = POOL[0]!;

describe('generateCountryQuestions', () => {
  it('produces the full factual set with valid, correct-bearing options', () => {
    const qs = generateCountryQuestions(NG, POOL);
    // 4 forward (flag/capital/currency/continent) + language + 3 reverse
    // (flag-id/capital-of/currency-of, the last only because currencies are unique here)
    expect(qs.map((q) => q.slug).sort()).toEqual([
      'gen-capital',
      'gen-capital-of',
      'gen-continent',
      'gen-currency',
      'gen-currency-of',
      'gen-flag',
      'gen-flag-id',
      'gen-language',
    ]);

    for (const q of qs) {
      // correctIndex is in range and points at the right value
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex).toBeLessThan(q.options.length);
      expect(q.options.length).toBeGreaterThanOrEqual(2);
      // options are unique
      expect(new Set(q.options).size).toBe(q.options.length);
      expect(q.countryCode).toBe('NG');
      expect(q.isActive).toBe(true);
    }

    const bySlug = new Map(qs.map((q) => [q.slug, q]));
    expect(bySlug.get('gen-capital')!.options[bySlug.get('gen-capital')!.correctIndex]).toBe(
      'Nigeria City',
    );
    expect(bySlug.get('gen-continent')!.options[bySlug.get('gen-continent')!.correctIndex]).toBe(
      'Africa',
    );
    expect(bySlug.get('gen-currency')!.options[bySlug.get('gen-currency')!.correctIndex]).toBe(
      'Nigeria dollar',
    );
  });

  it('flag question is flag_match with flag-URL options pointing at the country flag', () => {
    const flag = generateCountryQuestions(NG, POOL).find((q) => q.slug === 'gen-flag')!;
    expect(flag.type).toBe('flag_match');
    // Contract: flag_match carries no question imageUrl — the type omits it.
    expect('imageUrl' in flag).toBe(false);
    for (const o of flag.options) expect(o).toMatch(/^https:\/\/flagcdn\.com\//);
    expect(flag.options[flag.correctIndex]).toBe('https://flagcdn.com/ng.svg');
  });

  it('reverse flag→country is image_identify with the flag as the prompt image and name options', () => {
    const q = generateCountryQuestions(NG, POOL).find((s) => s.slug === 'gen-flag-id')!;
    expect(q.type).toBe('image_identify');
    expect(q.imageUrl).toBe('https://flagcdn.com/ng.svg');
    expect(q.options[q.correctIndex]).toBe('Nigeria');
    for (const o of q.options) expect(POOL.map((c) => c.name)).toContain(o);
  });

  it('reverse capital→country resolves to the right country', () => {
    const q = generateCountryQuestions(NG, POOL).find((s) => s.slug === 'gen-capital-of')!;
    expect(q.question).toBe('Nigeria City is the capital of which country?');
    expect(q.options[q.correctIndex]).toBe('Nigeria');
  });

  it('language distractors never include a language the country itself speaks', () => {
    const q = generateCountryQuestions(NG, POOL).find((s) => s.slug === 'gen-language')!;
    expect(q.options[q.correctIndex]).toBe('Nigeriaish');
    expect(q.options.filter((o) => o === 'Nigeriaish')).toHaveLength(1);
  });

  it('reverse currency→country is SKIPPED when the currency is shared by another country', () => {
    const shared = [
      country({ code: 'FR', name: 'France', currencies: [{ name: 'Euro' }] }),
      country({ code: 'DE', name: 'Germany', currencies: [{ name: 'Euro' }] }),
    ];
    for (const c of shared) {
      const slugs = generateCountryQuestions(c, shared).map((q) => q.slug);
      expect(slugs).not.toContain('gen-currency-of'); // ambiguous → omitted
    }
  });

  it('continent distractors come only from inhabited continents, and never duplicate the answer', () => {
    const q = generateCountryQuestions(NG, POOL).find((s) => s.slug === 'gen-continent')!;
    for (const o of q.options) expect(CONTINENTS).toContain(o);
    const distractors = q.options.filter((o) => o !== 'Africa');
    for (const d of distractors) expect(TOUCHABLE_CONTINENTS).toContain(d);
    expect(distractors).not.toContain('Africa');
  });

  it('distractors exclude the correct answer (capital)', () => {
    const q = generateCountryQuestions(NG, POOL).find((s) => s.slug === 'gen-capital')!;
    expect(q.options.filter((o) => o === 'Nigeria City')).toHaveLength(1);
  });

  it('is deterministic — same input yields byte-identical output', () => {
    expect(generateCountryQuestions(NG, POOL)).toEqual(generateCountryQuestions(NG, POOL));
  });

  it('skips a type whose source field is null', () => {
    const sparse = country({
      code: 'XX',
      name: 'Nowhere',
      capital: null,
      flagUrl: null,
      currencies: null,
    });
    const qs = generateCountryQuestions(sparse, [sparse, ...POOL]);
    const slugs = qs.map((q) => q.slug);
    expect(slugs).not.toContain('gen-capital');
    expect(slugs).not.toContain('gen-flag');
    expect(slugs).not.toContain('gen-currency');
    expect(slugs).toContain('gen-continent'); // continent needs no source pool
  });

  it('with no other countries, only the continent question can be built', () => {
    const qs = generateCountryQuestions(NG, [NG]);
    expect(qs.map((q) => q.slug)).toEqual(['gen-continent']);
  });

  it('with a single other country, an MCQ has exactly 2 options', () => {
    const qs = generateCountryQuestions(NG, [NG, POOL[1]!]);
    const capital = qs.find((q) => q.slug === 'gen-capital')!;
    expect(capital.options).toHaveLength(2);
    expect(capital.options).toContain('Nigeria City');
    expect(capital.options).toContain('Japan City');
  });

  it('every generated question is valid seed content (NewChallengeQuestionContent)', () => {
    for (const q of generateAllQuestions(POOL)) {
      expect(() => NewChallengeQuestionContent.parse(q)).not.toThrow();
    }
  });
});

describe('generateAllQuestions', () => {
  it('generates the full set across the pool (8 per country here)', () => {
    const all = generateAllQuestions(POOL);
    expect(all).toHaveLength(POOL.length * 8);
    // slugs are unique within each country
    for (const c of POOL) {
      const slugs = all.filter((q) => q.countryCode === c.code).map((q) => q.slug);
      expect(new Set(slugs).size).toBe(slugs.length);
    }
  });
});
