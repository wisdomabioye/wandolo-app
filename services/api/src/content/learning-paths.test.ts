// E-10 — guards the authored learning paths (`content/learning_paths.json`):
// validates against the seed's authoring schema, every country code is a real
// V1 country (so the FK resolves at seed), the difficulty is a valid enum
// value, and slugs are unique.

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { describe, expect, it, beforeAll } from 'vitest';
import { LEARNING_PATH_DIFFICULTIES } from '@wandolo/shared';
import { NewLearningPathContent } from '../db/seed/utils.js';
import { V1_COUNTRIES } from './v1Countries.js';

const FILE = path.resolve(process.cwd(), 'content/learning_paths.json');
const V1_CODES = new Set(V1_COUNTRIES.map((c) => c.code));
const VALID_DIFFICULTIES = new Set<string>(LEARNING_PATH_DIFFICULTIES);

let raw: unknown[];
let paths: ReturnType<typeof NewLearningPathContent.parse>[];

beforeAll(async () => {
  raw = JSON.parse(await fs.readFile(FILE, 'utf8'));
  paths = raw.map((r) => NewLearningPathContent.parse(r));
});

describe('learning_paths.json', () => {
  it('is a non-empty JSON array; every row validates against the authoring schema', () => {
    expect(Array.isArray(raw)).toBe(true);
    expect(paths.length).toBeGreaterThan(0);
    expect(paths).toHaveLength(raw.length);
  });

  it('slugs are unique', () => {
    const slugs = paths.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('every country code is a real V1 country and codes are unique within a path', () => {
    for (const p of paths) {
      expect(p.countryCodes.length).toBeGreaterThan(0);
      expect(new Set(p.countryCodes).size, `${p.slug} has duplicate countries`).toBe(
        p.countryCodes.length,
      );
      for (const code of p.countryCodes) {
        expect(V1_CODES.has(code), `${p.slug} → unknown country ${code}`).toBe(true);
      }
    }
  });

  it('uses a valid difficulty when set', () => {
    for (const p of paths) {
      if (p.difficulty !== undefined) {
        expect(VALID_DIFFICULTIES.has(p.difficulty), `${p.slug} difficulty ${p.difficulty}`).toBe(
          true,
        );
      }
    }
  });

  it('the World Tour path spans at least 6 continents', () => {
    const tour = paths.find((p) => p.slug === 'world-tour');
    expect(tour, 'world-tour path must exist').toBeDefined();
    const continents = new Set(
      tour!.countryCodes.map((code) => V1_COUNTRIES.find((c) => c.code === code)?.continent),
    );
    expect(continents.size).toBeGreaterThanOrEqual(6);
  });
});
