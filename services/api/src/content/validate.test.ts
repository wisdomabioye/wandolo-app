// E-01 — content validation: the example passes, and each minimum / shape
// rule reports the right field path.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { stringify as toYaml } from 'yaml';
import { describe, expect, it } from 'vitest';
import {
  formatReport,
  listContentYamls,
  validateContentDir,
  validateCountryYaml,
} from './validate.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const COUNTRIES_DIR = path.resolve(here, '../../content/countries');
const EXAMPLE = path.join(COUNTRIES_DIR, '_example.yaml');

/** A known-good content object (mirrors _example.yaml in object form). */
function validContent(): Record<string, unknown> {
  const facts = (['geography', 'history', 'culture', 'nature'] as const).map((category, i) => ({
    id: `x-${i}`,
    title: `Fact ${i}`,
    content: `Body ${i}`,
    category,
  }));
  const gallery = Array.from({ length: 9 }, (_, i) => ({
    url: `https://example.com/${i}.jpg`,
    caption: `c${i}`,
    credit: 'Example',
  }));
  return {
    code: 'ZZ',
    code3: 'ZZZ',
    name: 'Zedland',
    officialName: 'The Republic of Zedland',
    tagline: 'A tagline.',
    continent: 'Europe',
    region: 'North',
    capital: 'Zed City',
    population: 100,
    areaKm2: 200,
    flagUrl: 'https://example.com/f.svg',
    heroImageUrl: 'https://example.com/h.jpg',
    difficultyLevel: 1,
    languages: ['Zedish'],
    currencies: [{ code: 'ZED', name: 'Zed Dollar', symbol: 'Z$' }],
    timezones: ['UTC+00:00'],
    facts,
    culture: {
      cuisine: ['a', 'b'],
      traditions: ['a', 'b'],
      music: ['a', 'b'],
      landmarks: [
        { name: 'L1', description: 'd', imageUrl: 'https://example.com/l1.jpg' },
        { name: 'L2', description: 'd', imageUrl: 'https://example.com/l2.jpg' },
      ],
    },
    gallery,
    whyVisit: ['one', 'two'],
    etiquetteTip: 'Be kind.',
  };
}

describe('validateCountryYaml', () => {
  it('accepts a complete document', () => {
    expect(validateCountryYaml(toYaml(validContent()))).toEqual([]);
  });

  it('flags fewer than 4 facts on the facts path', () => {
    const c = validContent();
    c.facts = (c.facts as unknown[]).slice(0, 3);
    const errs = validateCountryYaml(toYaml(c));
    expect(errs.some((e) => e.startsWith('facts:'))).toBe(true);
  });

  it('requires exactly 9 gallery images', () => {
    const c = validContent();
    c.gallery = (c.gallery as unknown[]).slice(0, 8);
    expect(validateCountryYaml(toYaml(c)).some((e) => e.startsWith('gallery:'))).toBe(true);
  });

  it('requires >=2 landmarks under culture.landmarks', () => {
    const c = validContent();
    (c.culture as { landmarks: unknown[] }).landmarks = [
      { name: 'only', description: 'd', imageUrl: 'https://example.com/x.jpg' },
    ];
    expect(
      validateCountryYaml(toYaml(c)).some((e) => e.startsWith('culture.landmarks:')),
    ).toBe(true);
  });

  it('rejects an invalid continent on the continent path', () => {
    const c = validContent();
    c.continent = 'Atlantis';
    expect(validateCountryYaml(toYaml(c)).some((e) => e.startsWith('continent:'))).toBe(true);
  });

  it('rejects unknown extra keys (strict schema)', () => {
    const c = validContent();
    c.surprise = true;
    expect(validateCountryYaml(toYaml(c)).length).toBeGreaterThan(0);
  });

  it('caps whyVisit at 3', () => {
    const c = validContent();
    c.whyVisit = ['a', 'b', 'c', 'd'];
    expect(validateCountryYaml(toYaml(c)).some((e) => e.startsWith('whyVisit:'))).toBe(true);
  });

  it('reports a YAML parse error', () => {
    const errs = validateCountryYaml(':\n  - [unclosed');
    expect(errs[0]).toMatch(/^\(yaml\):/);
  });
});

describe('_example.yaml + directory scan', () => {
  it('the shipped _example.yaml passes', () => {
    expect(validateCountryYaml(readFileSync(EXAMPLE, 'utf8'))).toEqual([]);
  });

  it('lists only .yaml files', async () => {
    const files = await listContentYamls(COUNTRIES_DIR);
    expect(files).toContain('_example.yaml');
    expect(files.every((f) => f.endsWith('.yaml'))).toBe(true);
  });

  it('validates the whole content/countries directory clean', async () => {
    const report = await validateContentDir(COUNTRIES_DIR);
    expect(report.ok).toBe(true);
  });
});

describe('formatReport', () => {
  it('lists failures with their errors and a pass count', () => {
    const out = formatReport({
      ok: false,
      results: [
        { file: 'ng.yaml', ok: true, errors: [] },
        { file: 'jp.yaml', ok: false, errors: ['facts: too few', 'gallery: wrong count'] },
      ],
    });
    expect(out).toContain('✗ jp.yaml');
    expect(out).toContain('facts: too few');
    expect(out).toContain('gallery: wrong count');
    expect(out).toContain('1/2 files valid.');
  });

  it('reports all-valid cleanly', () => {
    const out = formatReport({ ok: true, results: [{ file: 'ng.yaml', ok: true, errors: [] }] });
    expect(out).toContain('1/1 files valid.');
    expect(out).not.toContain('✗');
  });
});
