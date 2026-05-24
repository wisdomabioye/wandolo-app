// Seed CLI logic. Per build-stages/B.md §B-09. Pure functions + run()
// orchestrator — all testable. Process entry lives in ./index.ts.
//
// Reads content JSON from `services/api/content/<table>.json` (cwd-relative,
// so scripts must be invoked from the api workspace — which `pnpm` enforces).
// `run()` returns `{ summaries, exitCode }`; the entry shim exits with the
// returned code (0 on full success, 1 if any row had an error).

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '../schema/index.js';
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
    } else {
      throw new Error(`unknown flag: ${f}`);
    }
  }
  return { section, env, dryRun, contentDir };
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

async function runSection(
  db: Db,
  contentDir: string,
  section: Exclude<Section, 'all'>,
  opts: UpsertOptions,
): Promise<RunSummary> {
  switch (section) {
    case 'countries': {
      const rows = await loadContent(contentDir, 'countries');
      return runUpserts(
        'countries',
        rows,
        (r) => (r as { code: string }).code ?? '(missing code)',
        (r) => upsertCountry(db, r, opts),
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
      const rows = await loadContent(contentDir, 'challenge_questions');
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
      return runUpserts(
        'learning_paths',
        rows,
        (r) => (r as { slug: string }).slug ?? '(missing slug)',
        (r) => upsertLearningPath(db, r, opts),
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
        const summary = await runSection(db, args.contentDir, s, opts);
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
