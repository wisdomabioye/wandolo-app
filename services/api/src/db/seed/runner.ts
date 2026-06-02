// Seed CLI logic. Per build-stages/B.md §B-09. Pure functions + run()
// orchestrator — all testable. Process entry lives in ./index.ts.
//
// Reads content JSON from `services/api/content/<table>.json` (cwd-relative,
// so scripts must be invoked from the api workspace — which `pnpm` enforces).
// `run()` returns `{ summaries, exitCode }`; the entry shim exits with the
// returned code (0 on full success, 1 if any row had an error).

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '../schema/index.js';
import { getEnv } from '../../config/env.js';
import {
  applyGalleryCredits,
  resolveCountryImageUrls,
  resolvePathImageUrls,
} from '../../content/images/refs.js';
import { loadAllCountryCredits } from '../../content/images/credits.js';
import { loadImageVersions } from '../../content/images/versions.js';
import { generateAllQuestions, type GenCountry } from '../../content/generateQuestions.js';
import {
  runUpserts,
  upsertAchievement,
  upsertChallengeQuestion,
  upsertCountry,
  upsertDailyDiscovery,
  upsertLearningPath,
  type Db,
  type RunSummary,
  type UpsertOptions,
} from './utils.js';

type Section = 'countries' | 'questions' | 'achievements' | 'paths' | 'daily' | 'all';
type Env = 'dev' | 'staging' | 'prod';

interface CliArgs {
  section: Section;
  env: Env;
  dryRun: boolean;
  contentDir: string;
  /** Country-code subset filter (`--only=NG,JP`); applies to the countries section. */
  only?: readonly string[];
}

const SECTIONS: ReadonlyArray<Exclude<Section, 'all'>> = [
  'countries',
  'questions',
  'achievements',
  'paths',
  'daily',
];

export function parseArgs(argv: string[]): CliArgs {
  // argv: [node, script, section, ...flags]
  const [, , rawSection, ...flags] = argv;
  if (!rawSection || !['countries', 'questions', 'achievements', 'paths', 'daily', 'all'].includes(rawSection)) {
    throw new Error(
      `usage: seed <countries|questions|achievements|paths|daily|all> [--env=dev|staging|prod] [--dry-run] [--content=<dir>]`,
    );
  }
  const section = rawSection as Section;

  let env: Env = 'dev';
  let dryRun = false;
  let contentDir = path.resolve(process.cwd(), 'content');
  let only: string[] | undefined;
  for (const f of flags) {
    if (f === '--dry-run') dryRun = true;
    else if (f.startsWith('--env=')) {
      const v = f.slice('--env='.length);
      if (v !== 'dev' && v !== 'staging' && v !== 'prod') {
        throw new Error(`--env must be dev|staging|prod, got "${v}"`);
      }
      env = v;
    } else if (f.startsWith('--content=')) {
      contentDir = path.resolve(process.cwd(), f.slice('--content='.length));
    } else if (f.startsWith('--only=')) {
      only = f
        .slice('--only='.length)
        .split(',')
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);
    } else {
      throw new Error(`unknown flag: ${f}`);
    }
  }
  return { section, env, dryRun, contentDir, only };
}

export function resolveDatabaseUrl(env: Env): string {
  const key = env === 'dev' ? 'DATABASE_URL' : env === 'staging' ? 'DATABASE_URL_STAGING' : 'DATABASE_URL_PROD';
  const url = process.env[key];
  if (!url) {
    throw new Error(`${key} is not set; required for --env=${env}`);
  }
  return url;
}

/**
 * Load and JSON-parse a content file. Returns `[]` if the file doesn't exist,
 * so partial-content directories don't crash `seed:all`. Throws on parse
 * errors or non-array shapes.
 */
export async function loadContent(contentDir: string, name: string): Promise<unknown[]> {
  const file = path.join(contentDir, `${name}.json`);
  let raw: string;
  try {
    raw = await fs.readFile(file, 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw err;
  }
  const parsed = JSON.parse(raw);
  if (!Array.isArray(parsed)) {
    throw new Error(`${file} must contain a JSON array (got ${typeof parsed})`);
  }
  return parsed;
}

/**
 * Load per-country authoring YAMLs from `<contentDir>/countries/` (E-04).
 * One file per country; `_*.yaml` (e.g. `_example.yaml`) are skipped. Returns
 * `[]` if the directory is absent so `seed:all` doesn't crash before content
 * exists. Per-row shape validation happens in `upsertCountry`; the strict
 * content minimums are a separate gate (`pnpm content:validate`, E-01).
 */
export async function loadCountryYamls(countriesDir: string): Promise<unknown[]> {
  let entries: string[];
  try {
    entries = await fs.readdir(countriesDir);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw err;
  }
  const files = entries.filter((f) => f.endsWith('.yaml') && !f.startsWith('_')).sort();
  const rows: unknown[] = [];
  for (const f of files) {
    const raw = await fs.readFile(path.join(countriesDir, f), 'utf8');
    try {
      rows.push(parseYaml(raw));
    } catch (err) {
      throw new Error(`${f}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  return rows;
}

/**
 * Load per-country challenge-question YAMLs from `<contentDir>/questions/`
 * (E-05). One file per country, mirroring `countries/<CODE>.yaml`. Each file
 * declares `countryCode` once and a `questions` list; the code is folded into
 * every row so authoring isn't repetitive and the seed's per-row validation
 * (`upsertChallengeQuestion`) still sees a complete shape. `_*.yaml` skipped;
 * `[]` if the directory is absent (so `seed:all` doesn't crash pre-content).
 */
export async function loadQuestionYamls(questionsDir: string): Promise<unknown[]> {
  let entries: string[];
  try {
    entries = await fs.readdir(questionsDir);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw err;
  }
  const files = entries.filter((f) => f.endsWith('.yaml') && !f.startsWith('_')).sort();
  const rows: unknown[] = [];
  for (const f of files) {
    let doc: unknown;
    try {
      doc = parseYaml(await fs.readFile(path.join(questionsDir, f), 'utf8'));
    } catch (err) {
      throw new Error(`${f}: ${err instanceof Error ? err.message : String(err)}`);
    }
    const { countryCode, questions } = (doc ?? {}) as {
      countryCode?: string;
      questions?: unknown;
    };
    if (!countryCode) throw new Error(`${f}: missing top-level 'countryCode'`);
    if (!Array.isArray(questions)) throw new Error(`${f}: expected a 'questions' array`);
    for (const q of questions) {
      // File-level `countryCode` is authoritative (the folder/file convention
      // defines the country) — spread it LAST so a stray per-row value can't
      // silently reassign the question to another country.
      rows.push(q && typeof q === 'object' ? { ...(q as object), countryCode } : q);
    }
  }
  return rows;
}

/** Load the active countries (just the fields the question generator needs) so
 *  generated questions + distractors come from the seeded catalog. */
async function loadGenCountries(db: Db): Promise<GenCountry[]> {
  return db
    .select({
      code: schema.countries.code,
      name: schema.countries.name,
      capital: schema.countries.capital,
      continent: schema.countries.continent,
      currencies: schema.countries.currencies,
      languages: schema.countries.languages,
      flagUrl: schema.countries.flagUrl,
    })
    .from(schema.countries)
    .where(eq(schema.countries.isActive, true));
}

async function runSection(
  db: Db,
  contentDir: string,
  section: Exclude<Section, 'all'>,
  opts: UpsertOptions,
  only?: readonly string[],
): Promise<RunSummary> {
  switch (section) {
    case 'countries': {
      const all = await loadCountryYamls(path.join(contentDir, 'countries'));
      const rows = only
        ? all.filter((r) => only.includes(((r as { code?: string }).code ?? '').toUpperCase()))
        : all;
      // Content stores R2 images as keys; resolve them to full URLs against the
      // single configured CDN base (R2_PUBLIC_URL) before persisting. No-op for
      // the external flag and when the base is unset (keys stay relative).
      const imageBase = getEnv().R2_PUBLIC_URL ?? '';
      // Real photographer credits (from each country folder's `_credits.json`)
      // override the authoring placeholders (e.g. gallery attribution).
      const credits = await loadAllCountryCredits(path.join(contentDir, '_images'));
      // Per-image content hashes → cache-busting `?v=` so a replaced image
      // (same R2 key/URL) isn't masked by the client's URL-keyed image cache.
      const versions = await loadImageVersions(path.join(contentDir, '_images'));
      return runUpserts(
        'countries',
        rows,
        (r) => (r as { code: string }).code ?? '(missing code)',
        (r) =>
          upsertCountry(
            db,
            resolveCountryImageUrls(applyGalleryCredits(r, credits), imageBase, versions),
            opts,
          ),
      );
    }
    case 'achievements': {
      const rows = await loadContent(contentDir, 'achievements');
      return runUpserts(
        'achievements',
        rows,
        (r) => (r as { slug: string }).slug ?? '(missing slug)',
        (r) => upsertAchievement(db, r, opts),
      );
    }
    case 'questions': {
      // Authored YAML questions + auto-generated factual questions (flag /
      // capital / currency / continent) derived from the seeded countries.
      const authored = await loadQuestionYamls(path.join(contentDir, 'questions'));
      const generated = generateAllQuestions(await loadGenCountries(db));
      const rows = [...authored, ...generated];
      return runUpserts(
        'challenge_questions',
        rows,
        (r) => {
          const { countryCode, slug } = r as { countryCode: string; slug: string };
          return `${countryCode ?? '?'}/${slug ?? '?'}`;
        },
        (r) => upsertChallengeQuestion(db, r, opts),
      );
    }
    case 'paths': {
      const rows = await loadContent(contentDir, 'learning_paths');
      const imageBase = getEnv().R2_PUBLIC_URL ?? '';
      const versions = await loadImageVersions(path.join(contentDir, '_images'));
      return runUpserts(
        'learning_paths',
        rows,
        (r) => (r as { slug: string }).slug ?? '(missing slug)',
        (r) => upsertLearningPath(db, resolvePathImageUrls(r, imageBase, versions), opts),
      );
    }
    case 'daily': {
      const rows = await loadContent(contentDir, 'daily_discoveries');
      return runUpserts(
        'daily_discoveries',
        rows,
        (r) => (r as { featuredDate: string }).featuredDate ?? '(missing featuredDate)',
        (r) => upsertDailyDiscovery(db, r, opts),
      );
    }
  }
}

export async function run(args: CliArgs): Promise<{ summaries: RunSummary[]; exitCode: 0 | 1 }> {
  const url = resolveDatabaseUrl(args.env);
  const client = postgres(url, { max: 4, onnotice: () => {} });
  const db: Db = drizzle(client, { schema });
  const opts: UpsertOptions = { dryRun: args.dryRun };
  const summaries: RunSummary[] = [];

  try {
    const sections: Exclude<Section, 'all'>[] =
      args.section === 'all' ? [...SECTIONS] : [args.section];

    for (const s of sections) {
      try {
        const summary = await runSection(db, args.contentDir, s, opts, args.only);
        summaries.push(summary);
      } catch (err) {
        // Catch section-level failures (malformed JSON, FS errors) so a bad
        // content file in one table doesn't crash the rest of seed:all.
        summaries.push({
          table: s,
          inserted: 0,
          updated: 0,
          unchanged: 0,
          errors: [
            {
              index: -1,
              key: '(load)',
              message: err instanceof Error ? err.message : String(err),
            },
          ],
        });
      }
    }
  } finally {
    await client.end({ timeout: 5 });
  }

  const hasErrors = summaries.some((s) => s.errors.length > 0);
  return { summaries, exitCode: hasErrors ? 1 : 0 };
}
