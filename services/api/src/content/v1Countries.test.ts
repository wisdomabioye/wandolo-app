// E-06 — verifies the V1 country set invariants AND that the human-facing
// `_v1-list.md` tracker stays in lock-step with the `V1_COUNTRIES` module.

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { CONTINENTS } from '@wandolo/shared';
import { V1_COUNTRIES, V1_COUNTRY_COUNT, v1CountByContinent } from './v1Countries.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const LIST_MD = path.resolve(here, '../../content/countries/_v1-list.md');

interface MdRow {
  code: string;
  name: string;
  continent: string;
  pilot: boolean;
}

/** Parse the markdown table rows (skipping the header + separator). */
function parseListMd(): MdRow[] {
  const text = readFileSync(LIST_MD, 'utf8');
  const rows: MdRow[] = [];
  for (const line of text.split('\n')) {
    const m = /^\|\s*([A-Z]{2})\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|$/.exec(line.trim());
    if (!m) continue;
    rows.push({ code: m[1]!, name: m[2]!, continent: m[3]!, pilot: m[4]! === '✶' });
  }
  return rows;
}

describe('V1_COUNTRIES invariants', () => {
  it('contains exactly 50 countries', () => {
    expect(V1_COUNTRY_COUNT).toBe(50);
  });

  it('has unique, valid ISO alpha-2 codes', () => {
    const codes = V1_COUNTRIES.map((c) => c.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const code of codes) expect(code).toMatch(/^[A-Z]{2}$/);
  });

  it('assigns every country a valid continent', () => {
    for (const c of V1_COUNTRIES) expect(CONTINENTS).toContain(c.continent);
  });

  it('marks exactly the 5 documented pilots', () => {
    const pilots = V1_COUNTRIES.filter((c) => c.pilot).map((c) => c.code).sort();
    expect(pilots).toEqual(['AU', 'BR', 'FR', 'JP', 'NG']);
  });

  it('distributes across all inhabited continents (sum 50)', () => {
    const counts = v1CountByContinent();
    expect(counts.Antarctica).toBe(0);
    expect(Object.values(counts).reduce((a, b) => a + b, 0)).toBe(50);
  });
});

describe('_v1-list.md tracker', () => {
  it('matches the V1_COUNTRIES module exactly (no drift)', () => {
    const md = parseListMd();
    const expected = V1_COUNTRIES.map((c) => ({
      code: c.code,
      name: c.name,
      continent: c.continent as string,
      pilot: c.pilot,
    }));
    expect(md).toEqual(expected);
  });
});
