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
import { stringify as toYaml } from 'yaml';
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
import {
  loadContent,
  loadCountryYamls,
  loadQuestionYamls,
  parseArgs,
  resolveDatabaseUrl,
  run,
} from './runner.js';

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

  it('parses --only=NG,JP into an uppercased code list', () => {
    expect(parseArgs(['node', 'script', 'countries', '--only=ng, jp']).only).toEqual(['NG', 'JP']);
  });

  it('leaves only undefined when --only is absent', () => {
    expect(parseArgs(['node', 'script', 'countries']).only).toBeUndefined();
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
    dir = mkdtempSync(path.join(tmpdir(), 'wandolo-seed-'));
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

// ───── loadCountryYamls (E-04) ───────────────────────────────────────────────

describe('loadCountryYamls', () => {
  let cdir: string;
  beforeAll(() => {
    cdir = mkdtempSync(path.join(tmpdir(), 'wandolo-countries-'));
  });
  afterAll(() => {
    rmSync(cdir, { recursive: true, force: true });
  });

  it('returns [] when the directory is absent', async () => {
    expect(await loadCountryYamls(path.join(cdir, 'nope'))).toEqual([]);
  });

  it('parses each .yaml and skips _-prefixed files', async () => {
    writeFileSync(path.join(cdir, 'ng.yaml'), toYaml({ code: 'NG', name: 'Nigeria' }));
    writeFileSync(path.join(cdir, 'jp.yaml'), toYaml({ code: 'JP', name: 'Japan' }));
    writeFileSync(path.join(cdir, '_example.yaml'), toYaml({ code: 'ZZ', name: 'Zedland' }));
    writeFileSync(path.join(cdir, 'notes.txt'), 'ignored');
    const rows = (await loadCountryYamls(cdir)) as Array<{ code: string }>;
    expect(rows.map((r) => r.code).sort()).toEqual(['JP', 'NG']);
  });

  it('throws with the filename on a malformed YAML', async () => {
    const bad = mkdtempSync(path.join(tmpdir(), 'wandolo-bad-'));
    writeFileSync(path.join(bad, 'broken.yaml'), ':\n  - [unclosed');
    await expect(loadCountryYamls(bad)).rejects.toThrow(/broken\.yaml/);
    rmSync(bad, { recursive: true, force: true });
  });
});

// ───── loadQuestionYamls (E-05) ──────────────────────────────────────────────

describe('loadQuestionYamls', () => {
  let qdir: string;
  beforeEach(() => {
    qdir = mkdtempSync(path.join(tmpdir(), 'wandolo-questions-'));
  });
  afterAll(() => {
    rmSync(qdir, { recursive: true, force: true });
  });

  it('returns [] when the directory is absent', async () => {
    expect(await loadQuestionYamls(path.join(qdir, 'nope'))).toEqual([]);
  });

  it('folds the file-level countryCode into every row and skips _-prefixed files', async () => {
    writeFileSync(
      path.join(qdir, 'ng.yaml'),
      toYaml({ countryCode: 'NG', questions: [{ slug: 'a' }, { slug: 'b' }] }),
    );
    writeFileSync(path.join(qdir, '_example.yaml'), toYaml({ countryCode: 'ZZ', questions: [{ slug: 'x' }] }));
    const rows = (await loadQuestionYamls(qdir)) as Array<{ countryCode: string; slug: string }>;
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.countryCode === 'NG')).toBe(true);
    expect(rows.map((r) => r.slug).sort()).toEqual(['a', 'b']);
  });

  it('makes the file-level countryCode authoritative over a stray per-row value', async () => {
    writeFileSync(
      path.join(qdir, 'ng.yaml'),
      toYaml({ countryCode: 'NG', questions: [{ slug: 'a', countryCode: 'JP' }] }),
    );
    const rows = (await loadQuestionYamls(qdir)) as Array<{ countryCode: string }>;
    expect(rows[0]!.countryCode).toBe('NG');
  });

  it('throws when the file is missing a top-level countryCode', async () => {
    writeFileSync(path.join(qdir, 'bad.yaml'), toYaml({ questions: [{ slug: 'a' }] }));
    await expect(loadQuestionYamls(qdir)).rejects.toThrow(/countryCode/);
  });

  it('throws when questions is not an array', async () => {
    writeFileSync(path.join(qdir, 'bad.yaml'), toYaml({ countryCode: 'NG', questions: 'nope' }));
    await expect(loadQuestionYamls(qdir)).rejects.toThrow(/questions/);
  });

  it('throws with the filename on malformed YAML', async () => {
    writeFileSync(path.join(qdir, 'broken.yaml'), ':\n  - [unclosed');
    await expect(loadQuestionYamls(qdir)).rejects.toThrow(/broken\.yaml/);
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
    dir = mkdtempSync(path.join(tmpdir(), 'wandolo-seed-run-'));
    mkdirSync(dir, { recursive: true });
  });

  function writeFixtures(files: Record<string, unknown[]>): void {
    for (const [name, rows] of Object.entries(files)) {
      writeFileSync(path.join(dir, `${name}.json`), JSON.stringify(rows));
    }
  }

  // E-04: countries seed from per-country YAML under content/countries/.
  function writeCountryYamls(rows: Array<Record<string, unknown>>): void {
    const cdir = path.join(dir, 'countries');
    mkdirSync(cdir, { recursive: true });
    for (const r of rows) {
      writeFileSync(path.join(cdir, `${String(r.code).toLowerCase()}.yaml`), toYaml(r));
    }
  }

  // E-05: questions seed from per-country YAML under content/questions/, one
  // file per country (`countryCode` once + a `questions` list). Groups the flat
  // fixture rows by countryCode to mirror real authoring.
  function writeQuestionYamls(rows: Array<Record<string, unknown>>): void {
    const qdir = path.join(dir, 'questions');
    mkdirSync(qdir, { recursive: true });
    const byCode = new Map<string, Array<Record<string, unknown>>>();
    for (const r of rows) {
      const code = String(r.countryCode);
      (byCode.get(code) ?? byCode.set(code, []).get(code)!).push(r);
    }
    for (const [code, questions] of byCode) {
      writeFileSync(path.join(qdir, `${code.toLowerCase()}.yaml`), toYaml({ countryCode: code, questions }));
    }
  }

  function makeArgs(
    section: 'countries' | 'all' | 'achievements',
    extras: Partial<{ dryRun: boolean; only: string[] }> = {},
  ) {
    return {
      section,
      env: 'dev' as const,
      dryRun: extras.dryRun ?? false,
      contentDir: dir,
      only: extras.only,
    };
  }

  it('seed countries: inserts new rows', async () => {
    writeCountryYamls([
      { code: 'NG', code3: 'NGA', name: 'Nigeria', continent: 'Africa' },
      { code: 'KE', code3: 'KEN', name: 'Kenya', continent: 'Africa' },
    ]);
    const { summaries, exitCode } = await run(makeArgs('countries'));
    expect(exitCode).toBe(0);
    expect(summaries[0]).toMatchObject({ inserted: 2, updated: 0, unchanged: 0, errors: [] });
  });

  it('seeds a FULL authored content file with jsonb fields intact (E-01/E-04 end-to-end)', async () => {
    writeCountryYamls([
      {
        code: 'QZ',
        code3: 'QZA',
        name: 'Quizland',
        officialName: 'Republic of Quizland',
        tagline: 'A test of the full content shape.',
        continent: 'Europe',
        region: 'North',
        capital: 'Quiz City',
        population: 1000,
        areaKm2: 500,
        flagUrl: 'https://example.com/qz.svg',
        heroImageUrl: 'https://example.com/qz.jpg',
        difficultyLevel: 2,
        languages: ['Quizish'],
        currencies: [{ code: 'QZD', name: 'Quiz Dollar', symbol: 'Q$' }],
        timezones: ['UTC+00:00'],
        facts: [{ id: 'q1', title: 'Fact', content: 'Body', category: 'geography' }],
        culture: {
          cuisine: ['stew'],
          traditions: ['festival'],
          music: ['folk'],
          landmarks: [{ name: 'Arch', description: 'big', imageUrl: 'https://example.com/a.jpg' }],
        },
        gallery: [{ url: 'https://example.com/g1.jpg', caption: 'c', credit: 'x' }],
        whyVisit: ['one', 'two'],
        etiquetteTip: 'Be kind.',
      },
    ]);
    const { summaries, exitCode } = await run(makeArgs('countries'));
    expect(exitCode).toBe(0);
    expect(summaries[0]).toMatchObject({ inserted: 1, errors: [] });

    // jsonb columns round-tripped through upsertCountry / NewCountrySchema.
    const [row] = await db().select().from(countries).where(eq(countries.code, 'QZ'));
    expect(row!.facts).toEqual([{ id: 'q1', title: 'Fact', content: 'Body', category: 'geography' }]);
    expect(row!.culture).toMatchObject({ cuisine: ['stew'], landmarks: [{ name: 'Arch' }] });
    expect(row!.gallery).toEqual([{ url: 'https://example.com/g1.jpg', caption: 'c', credit: 'x' }]);
    expect(row!.currencies).toEqual([{ code: 'QZD', name: 'Quiz Dollar', symbol: 'Q$' }]);
  });

  it('--only filters countries to the listed codes', async () => {
    writeCountryYamls([
      { code: 'NG', code3: 'NGA', name: 'Nigeria', continent: 'Africa' },
      { code: 'KE', code3: 'KEN', name: 'Kenya', continent: 'Africa' },
    ]);
    const { summaries, exitCode } = await run(makeArgs('countries', { only: ['NG'] }));
    expect(exitCode).toBe(0);
    expect(summaries[0]).toMatchObject({ inserted: 1, errors: [] });
    const ke = await db().select().from(countries).where(eq(countries.code, 'KE'));
    expect(ke).toHaveLength(0);
  });

  it('skips _-prefixed files when seeding', async () => {
    writeCountryYamls([{ code: 'NG', code3: 'NGA', name: 'Nigeria', continent: 'Africa' }]);
    // A bad row in an underscore file would error IF it were read — it must not be.
    writeFileSync(
      path.join(dir, 'countries', '_draft.yaml'),
      toYaml({ code: 'bad', name: 'should be skipped' }),
    );
    const { summaries, exitCode } = await run(makeArgs('countries'));
    expect(exitCode).toBe(0);
    expect(summaries[0]).toMatchObject({ inserted: 1, errors: [] });
  });

  it('re-running yields all unchanged (acceptance: zero diffs on re-run)', async () => {
    writeCountryYamls([{ code: 'JP', code3: 'JPN', name: 'Japan', continent: 'Asia' }]);
    await run(makeArgs('countries'));
    const second = await run(makeArgs('countries'));
    expect(second.summaries[0]).toMatchObject({ inserted: 0, updated: 0, unchanged: 1, errors: [] });
    expect(second.exitCode).toBe(0);
  });

  it('editing one field re-upserts only that row (acceptance: selective updates)', async () => {
    writeCountryYamls([
      { code: 'FR', code3: 'FRA', name: 'France', continent: 'Europe' },
      { code: 'DE', code3: 'DEU', name: 'Germany', continent: 'Europe' },
    ]);
    await run(makeArgs('countries'));

    // Edit only France's name; Germany unchanged.
    writeCountryYamls([
      { code: 'FR', code3: 'FRA', name: 'République française', continent: 'Europe' },
      { code: 'DE', code3: 'DEU', name: 'Germany', continent: 'Europe' },
    ]);
    const { summaries } = await run(makeArgs('countries'));
    expect(summaries[0]).toMatchObject({ inserted: 0, updated: 1, unchanged: 1, errors: [] });
  });

  it('--dry-run does not persist (no rows created)', async () => {
    writeCountryYamls([{ code: 'IT', code3: 'ITA', name: 'Italy', continent: 'Europe' }]);
    const { summaries, exitCode } = await run(makeArgs('countries', { dryRun: true }));
    expect(exitCode).toBe(0);
    expect(summaries[0]?.inserted).toBe(1);
    const rows = await db().select().from(countries).where(eq(countries.code, 'IT'));
    expect(rows).toHaveLength(0); // dry-run, nothing committed
  });

  it('reports a malformed country YAML as a section-level error (does not crash run)', async () => {
    mkdirSync(path.join(dir, 'countries'), { recursive: true });
    writeFileSync(path.join(dir, 'countries', 'broken.yaml'), ':\n  - [unclosed');
    const { exitCode, summaries } = await run(makeArgs('countries'));
    expect(exitCode).toBe(1);
    expect(summaries[0]?.errors).toHaveLength(1);
    expect(summaries[0]?.errors[0]?.key).toBe('(load)');
    expect(summaries[0]?.errors[0]?.message).toMatch(/broken\.yaml/);
  });

  it('reports a non-object YAML doc as a row-level error', async () => {
    mkdirSync(path.join(dir, 'countries'), { recursive: true });
    writeFileSync(path.join(dir, 'countries', 'weird.yaml'), '42');
    const { exitCode, summaries } = await run(makeArgs('countries'));
    expect(exitCode).toBe(1);
    expect(summaries[0]?.errors).toHaveLength(1);
  });

  it('exits 1 when any row errors (acceptance: invalid input fails non-zero)', async () => {
    writeCountryYamls([
      { code: 'us', code3: 'USA', name: 'lowercase', continent: 'South America' }, // bad: lowercase code
    ]);
    const { exitCode, summaries } = await run(makeArgs('countries'));
    expect(exitCode).toBe(1);
    expect(summaries[0]?.errors).toHaveLength(1);
    expect(summaries[0]?.errors[0]?.message).toMatch(/code/);
  });

  it('seed:all runs every section end-to-end with content in each', async () => {
    writeCountryYamls([
      { code: 'JP', code3: 'JPN', name: 'Japan', continent: 'Asia' },
      { code: 'NG', code3: 'NGA', name: 'Nigeria', continent: 'Africa' },
    ]);
    writeFixtures({
      achievements: [
        {
          slug: 'a-1',
          title: 'A',
          description: 'd',
          category: 'exploration',
          criteria: { type: 'countries_explored', threshold: 1 },
        },
      ],
      learning_paths: [
        { slug: 'asia-101', title: 'Asia 101', description: 'd', countryCodes: ['JP'] },
      ],
      daily_discoveries: [
        { countryCode: 'NG', featuredDate: '2026-05-23', previewFact: 'Nigeria fact' },
      ],
    });
    writeQuestionYamls([
      {
        countryCode: 'JP',
        slug: 'capital-1',
        type: 'multiple_choice',
        difficulty: 1,
        question: 'Capital?',
        options: ['Tokyo', 'Osaka', 'Kyoto'],
        correctIndex: 0,
      },
    ]);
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
    writeCountryYamls([{ code: 'JP', code3: 'JPN', name: 'Japan', continent: 'Asia' }]);
    writeQuestionYamls([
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
    ]);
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
    writeCountryYamls([{ code: 'JP', code3: 'JPN', name: 'Japan', continent: 'Asia' }]);
    writeFixtures({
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
    // No authored YAML, but the generator still emits the continent question
    // (it needs no distractor pool); flag/capital/currency are skipped with no
    // other countries to draw distractors from.
    expect(sumByTable.challenge_questions).toBe(1);
  });
});
