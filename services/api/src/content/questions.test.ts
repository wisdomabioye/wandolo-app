// E-05 — guards the authored challenge-question bank (`content/questions.json`).
// Validates against the SAME authoring schema the seed uses (no duplicate
// contract) plus content invariants that keep the H-01 picker satisfiable:
// every country with questions must have enough across the 2/2/1 difficulty
// split, slugs are unique, image-typed questions carry an image, and no V2
// `map_tap` sneaks into a V1 bank.

import path from 'node:path';
import { describe, expect, it, beforeAll } from 'vitest';
import { V1_QUESTION_TYPES } from '@wandolo/shared';
import { NewChallengeQuestionContent } from '../db/seed/utils.js';
import { loadQuestionYamls } from '../db/seed/runner.js';
import { V1_COUNTRIES } from './v1Countries.js';

// Drive the test through the SAME loader the seed uses (per-country YAML folder,
// countryCode folded in), so the test covers loader + content together.
const DIR = path.resolve(process.cwd(), 'content/questions');
const V1_CODES = new Set(V1_COUNTRIES.map((c) => c.code));
const isUrl = (s: string) => /^https?:\/\//.test(s);

let raw: unknown[];
let questions: ReturnType<typeof NewChallengeQuestionContent.parse>[];

beforeAll(async () => {
  raw = await loadQuestionYamls(DIR);
  questions = raw.map((r) => NewChallengeQuestionContent.parse(r));
});

describe('questions.json', () => {
  it('loads a non-empty set; every row validates against the authoring schema', () => {
    expect(Array.isArray(raw)).toBe(true);
    expect(questions.length).toBeGreaterThan(0);
    expect(questions).toHaveLength(raw.length);
  });

  it('slugs are globally unique', () => {
    const slugs = questions.map((q) => q.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('every countryCode is a V1 country', () => {
    for (const q of questions) {
      expect(V1_CODES.has(q.countryCode), `${q.slug} → unknown country ${q.countryCode}`).toBe(true);
    }
  });

  it('uses only V1 question types (no map_tap)', () => {
    const v1 = new Set<string>(V1_QUESTION_TYPES);
    for (const q of questions) {
      expect(v1.has(q.type), `${q.slug} uses non-V1 type ${q.type}`).toBe(true);
    }
  });

  it('correctIndex is in range for every question', () => {
    for (const q of questions) {
      expect(q.correctIndex).toBeGreaterThanOrEqual(0);
      expect(q.correctIndex, `${q.slug} correctIndex out of range`).toBeLessThan(q.options.length);
    }
  });

  it('true_false questions are exactly [True, False]', () => {
    for (const q of questions.filter((q) => q.type === 'true_false')) {
      expect(q.options, `${q.slug}`).toEqual(['True', 'False']);
    }
  });

  // Encodes the mobile renderer contract (apps/mobile question.tsx): flag_match
  // renders OPTIONS as a flag-image grid; image_identify shows question.imageUrl
  // as a prompt with text options; MC/TF are pure text. A mismatch renders
  // broken on device, which neither the backend nor a shape-only check catches.
  it('matches the mobile renderer contract per question type', () => {
    for (const q of questions) {
      if (q.type === 'flag_match') {
        expect(
          q.options.every(isUrl),
          `${q.slug}: flag_match options must be flag image URLs`,
        ).toBe(true);
        expect(q.imageUrl ?? null, `${q.slug}: flag_match must not set a prompt imageUrl`).toBeNull();
      } else if (q.type === 'image_identify') {
        expect(isUrl(q.imageUrl ?? ''), `${q.slug}: image_identify needs a prompt imageUrl`).toBe(true);
        expect(q.options.some(isUrl), `${q.slug}: image_identify options must be text`).toBe(false);
      } else {
        expect(q.imageUrl ?? null, `${q.slug}: text-type must not set imageUrl`).toBeNull();
        expect(q.options.some(isUrl), `${q.slug}: text-type options must not be URLs`).toBe(false);
      }
    }
  });

  it('every country with questions can satisfy the picker 2/2/1 difficulty split', () => {
    const byCountry = new Map<string, number[]>();
    for (const q of questions) {
      const arr = byCountry.get(q.countryCode) ?? [];
      arr.push(q.difficulty);
      byCountry.set(q.countryCode, arr);
    }
    for (const [code, diffs] of byCountry) {
      const d1 = diffs.filter((d) => d === 1).length;
      const d2 = diffs.filter((d) => d === 2).length;
      const d3 = diffs.filter((d) => d === 3).length;
      expect(diffs.length, `${code} has < 5 questions`).toBeGreaterThanOrEqual(5);
      expect(d1, `${code} needs >=2 difficulty-1`).toBeGreaterThanOrEqual(2);
      expect(d2, `${code} needs >=2 difficulty-2`).toBeGreaterThanOrEqual(2);
      expect(d3, `${code} needs >=1 difficulty-3`).toBeGreaterThanOrEqual(1);
    }
  });
});
