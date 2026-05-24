// CLI orchestrator tests for the seed harness.
//
// Covers:
//   - parseArgs (pure unit tests, no DB)
//   - resolveDatabaseUrl (pure, no DB)
//   - loadContent (filesystem only)
//   - run() integration: idempotency, field-edit triggers update, error → exit=1,
//     dry-run leaves DB untouched, --env=test path

import { mkdtempSync, rmSync, writeFileSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import {
  closeTestDb,
  db,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../../__tests__/db.js';
import { countries } from '../schema/countries.js';
import { loadContent, parseArgs, resolveDatabaseUrl, run } from './runner.js';

beforeAll(initTestDb);
afterAll(closeTestDb);
beforeEach(truncateAll);

// ───── parseArgs ────────────────────────────────────────────────────────────

describe('parseArgs', () => {
  it('defaults to env=dev, dryRun=false, content=./content', () => {
    const args = parseArgs(['node', 'script', 'countries']);
    expect(args).toMatchObject({ section: 'countries', env: 'dev', dryRun: false });
    expect(args.contentDir).toMatch(/content$/);
  });

  it('accepts every section keyword', () => {
    for (const s of ['countries', 'questions', 'achievements', 'paths', 'daily', 'all']) {
      expect(parseArgs(['node', 'script', s]).section).toBe(s);
    }
  });

  it('rejects unknown section', () => {
    expect(() => parseArgs(['node', 'script', 'nope'])).toThrow(/usage/);
  });

  it('parses --env=staging', () => {
    expect(parseArgs(['node', 'script', 'all', '--env=staging']).env).toBe('staging');
  });

  it('rejects invalid env', () => {
    expect(() => parseArgs(['node', 'script', 'all', '--env=qa'])).toThrow(/--env/);
  });

  it('parses --dry-run', () => {
    expect(parseArgs(['node', 'script', 'all', '--dry-run']).dryRun).toBe(true);
  });

  it('parses --content=<dir>', () => {
    const args = parseArgs(['node', 'script', 'all', '--content=/tmp/x']);
    expect(args.contentDir).toBe('/tmp/x');
  });

  it('rejects unknown flag', () => {
    expect(() => parseArgs(['node', 'script', 'all', '--bogus'])).toThrow(/unknown flag/);
  });
});

// ───── resolveDatabaseUrl ───────────────────────────────────────────────────

describe('resolveDatabaseUrl', () => {
  it('returns DATABASE_URL for dev', () => {
    vi.stubEnv('DATABASE_URL', 'postgres://dev');
    expect(resolveDatabaseUrl('dev')).toBe('postgres://dev');
    vi.unstubAllEnvs();
  });

  it('throws when staging URL is unset', () => {
    vi.stubEnv('DATABASE_URL_STAGING', '');
    expect(() => resolveDatabaseUrl('staging')).toThrow(/DATABASE_URL_STAGING is not set/);
    vi.unstubAllEnvs();
  });

  it('throws when prod URL is unset', () => {
    vi.stubEnv('DATABASE_URL_PROD', '');
    expect(() => resolveDatabaseUrl('prod')).toThrow(/DATABASE_URL_PROD is not set/);
    vi.unstubAllEnvs();
  });
});

// ───── loadContent ──────────────────────────────────────────────────────────

describe('loadContent', () => {
  let dir: string;
  beforeAll(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'roamer-seed-'));
  });
  afterAll(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('returns [] when the file does not exist', async () => {
    expect(await loadContent(dir, 'absent')).toEqual([]);
  });

  it('parses a JSON array', async () => {
    writeFileSync(path.join(dir, 'sample.json'), JSON.stringify([{ a: 1 }, { a: 2 }]));
    expect(await loadContent(dir, 'sample')).toEqual([{ a: 1 }, { a: 2 }]);
  });

  it('throws on non-array shape', async () => {
    writeFileSync(path.join(dir, 'object.json'), JSON.stringify({ not: 'array' }));
    await expect(loadContent(dir, 'object')).rejects.toThrow(/must contain a JSON array/);
  });
});

// ───── run (integration) ────────────────────────────────────────────────────

describe.skipIf(!integrationTestsEnabled)('run', () => {
  let dir: string;

  // CLI reads DATABASE_URL for --env=dev. Point it at the test DB so the
  // CLI integration runs against the same DB the helper truncates.
  beforeAll(() => {
    vi.stubEnv('DATABASE_URL', process.env.DATABASE_URL_TEST!);
  });
  afterAll(() => {
    vi.unstubAllEnvs();
  });

  beforeEach(() => {
    dir = mkdtempSync(path.join(tmpdir(), 'roamer-seed-run-'));
    mkdirSync(dir, { recursive: true });
  });

  function writeFixtures(files: Record<string, unknown[]>): void {
    for (const [name, rows] of Object.entries(files)) {
      writeFileSync(path.join(dir, `${name}.json`), JSON.stringify(rows));
    }
  }

  function makeArgs(section: 'countries' | 'all' | 'achievements', extras: Partial<{ dryRun: boolean }> = {}) {
    return {
      section,
      env: 'dev' as const,
      dryRun: extras.dryRun ?? false,
      contentDir: dir,
    };
  }

  it('seed countries: inserts new rows', async () => {
    writeFixtures({
      countries: [
        { code: 'NG', code3: 'NGA', name: 'Nigeria', continent: 'Africa' },
        { code: 'KE', code3: 'KEN', name: 'Kenya', continent: 'Africa' },
      ],
    });
    const { summaries, exitCode } = await run(makeArgs('countries'));
    expect(exitCode).toBe(0);
    expect(summaries[0]).toMatchObject({ inserted: 2, updated: 0, unchanged: 0, errors: [] });
  });

  it('re-running yields all unchanged (acceptance: zero diffs on re-run)', async () => {
    writeFixtures({
      countries: [{ code: 'JP', code3: 'JPN', name: 'Japan', continent: 'Asia' }],
    });
    await run(makeArgs('countries'));
    const second = await run(makeArgs('countries'));
    expect(second.summaries[0]).toMatchObject({ inserted: 0, updated: 0, unchanged: 1, errors: [] });
    expect(second.exitCode).toBe(0);
  });

  it('editing one field re-upserts only that row (acceptance: selective updates)', async () => {
    writeFixtures({
      countries: [
        { code: 'FR', code3: 'FRA', name: 'France', continent: 'Europe' },
        { code: 'DE', code3: 'DEU', name: 'Germany', continent: 'Europe' },
      ],
    });
    await run(makeArgs('countries'));

    // Edit only France's name; Germany unchanged.
    writeFixtures({
      countries: [
        { code: 'FR', code3: 'FRA', name: 'République française', continent: 'Europe' },
        { code: 'DE', code3: 'DEU', name: 'Germany', continent: 'Europe' },
      ],
    });
    const { summaries } = await run(makeArgs('countries'));
    expect(summaries[0]).toMatchObject({ inserted: 0, updated: 1, unchanged: 1, errors: [] });
  });

  it('--dry-run does not persist (no rows created)', async () => {
    writeFixtures({
      countries: [{ code: 'IT', code3: 'ITA', name: 'Italy', continent: 'Europe' }],
    });
    const { summaries, exitCode } = await run(makeArgs('countries', { dryRun: true }));
    expect(exitCode).toBe(0);
    expect(summaries[0]?.inserted).toBe(1);
    const rows = await db().select().from(countries).where(eq(countries.code, 'IT'));
    expect(rows).toHaveLength(0); // dry-run, nothing committed
  });

  it('reports a malformed content file as a section-level error (does not crash run)', async () => {
    writeFileSync(path.join(dir, 'countries.json'), '{not valid json');
    const { exitCode, summaries } = await run(makeArgs('countries'));
    expect(exitCode).toBe(1);
    expect(summaries[0]?.errors).toHaveLength(1);
    expect(summaries[0]?.errors[0]?.key).toBe('(load)');
  });

  it('reports content file with wrong shape as section-level error', async () => {
    writeFileSync(path.join(dir, 'countries.json'), '{"not": "array"}');
    const { exitCode, summaries } = await run(makeArgs('countries'));
    expect(exitCode).toBe(1);
    expect(summaries[0]?.errors[0]?.message).toMatch(/must contain a JSON array/);
  });

  it('exits 1 when any row errors (acceptance: invalid input fails non-zero)', async () => {
    writeFixtures({
      countries: [
        { code: 'us', code3: 'USA', name: 'lowercase', continent: 'Americas' }, // bad: lowercase code
      ],
    });
    const { exitCode, summaries } = await run(makeArgs('countries'));
    expect(exitCode).toBe(1);
    expect(summaries[0]?.errors).toHaveLength(1);
    expect(summaries[0]?.errors[0]?.message).toMatch(/code/);
  });

  it('seed:all runs every section end-to-end with content in each', async () => {
    writeFixtures({
      countries: [
        { code: 'JP', code3: 'JPN', name: 'Japan', continent: 'Asia' },
        { code: 'NG', code3: 'NGA', name: 'Nigeria', continent: 'Africa' },
      ],
      achievements: [
        {
          slug: 'a-1',
          title: 'A',
          description: 'd',
          category: 'exploration',
          criteria: { type: 'countries_explored', threshold: 1 },
        },
      ],
      challenge_questions: [
        {
          countryCode: 'JP',
          slug: 'capital-1',
          type: 'multiple_choice',
          difficulty: 1,
          question: 'Capital?',
          options: ['Tokyo', 'Osaka', 'Kyoto'],
          correctIndex: 0,
        },
      ],
      learning_paths: [
        { slug: 'asia-101', title: 'Asia 101', description: 'd', countryCodes: ['JP'] },
      ],
      daily_discoveries: [
        { countryCode: 'NG', featuredDate: '2026-05-23', previewFact: 'Nigeria fact' },
      ],
    });
    const result = await run({
      section: 'all',
      env: 'dev',
      dryRun: false,
      contentDir: dir,
    });
    expect(result.exitCode).toBe(0);
    for (const s of result.summaries) {
      expect(s.errors).toEqual([]);
      expect(s.inserted).toBeGreaterThan(0);
    }
  });

  it('challenge_questions keyOf uses countryCode/slug for error messages', async () => {
    writeFixtures({
      countries: [{ code: 'JP', code3: 'JPN', name: 'Japan', continent: 'Asia' }],
      challenge_questions: [
        // Bad: correctIndex past end of options → cross-field refinement fails
        {
          countryCode: 'JP',
          slug: 'bad-q',
          type: 'multiple_choice',
          difficulty: 1,
          question: 'q',
          options: ['A', 'B'],
          correctIndex: 5,
        },
      ],
    });
    const { summaries } = await run({
      section: 'all',
      env: 'dev',
      dryRun: false,
      contentDir: dir,
    });
    const q = summaries.find((s) => s.table === 'challenge_questions')!;
    expect(q.errors).toHaveLength(1);
    expect(q.errors[0]!.key).toBe('JP/bad-q');
  });

  it('seed:all (legacy ordering check) still hits all 5 tables', async () => {
    writeFixtures({
      countries: [{ code: 'JP', code3: 'JPN', name: 'Japan', continent: 'Asia' }],
      achievements: [
        {
          slug: 'first_steps',
          title: 'First Steps',
          description: 'd',
          category: 'exploration',
          criteria: { type: 'countries_explored', threshold: 1 },
        },
      ],
      // questions / paths / daily intentionally absent — loadContent returns [].
    });
    const { summaries, exitCode } = await run({
      section: 'all',
      env: 'dev',
      dryRun: false,
      contentDir: dir,
    });
    expect(exitCode).toBe(0);
    expect(summaries.map((s) => s.table)).toEqual([
      'countries',
      'challenge_questions',
      'achievements',
      'learning_paths',
      'daily_discoveries',
    ]);
    const sumByTable = Object.fromEntries(summaries.map((s) => [s.table, s.inserted]));
    expect(sumByTable.countries).toBe(1);
    expect(sumByTable.achievements).toBe(1);
    expect(sumByTable.challenge_questions).toBe(0); // no file
  });
});
