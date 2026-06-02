// Shared content-file discovery + loading for the author CLIs (content:images,
// content:images:fetch). Centralised so the two CLIs can't drift on where the
// content lives, how country codes are selected, or how paths are validated.

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { CountryContentSchema, type CountryContent } from '@wandolo/shared';
import { NewLearningPathContent } from '../db/seed/utils.js';

export const CONTENT_DIR = path.resolve(process.cwd(), 'content');
export const COUNTRIES_DIR = path.join(CONTENT_DIR, 'countries');
export const PATHS_FILE = path.join(CONTENT_DIR, 'learning_paths.json');
/** Where binaries are staged before upload — `<STAGING_DIR>/<key>`. */
export const STAGING_DIR = path.join(CONTENT_DIR, '_images');

/** Authored country YAMLs (skips `_example.yaml`-style templates), sorted. */
export async function listCountryYamlFiles(): Promise<string[]> {
  return (await fs.readdir(COUNTRIES_DIR))
    .filter((f) => f.endsWith('.yaml') && !f.startsWith('_'))
    .sort();
}

/** Resolve which country files the CLI args select. `all`/no-args → every
 *  country; `paths` alone (no codes) → none; otherwise the named codes. The
 *  `all`/`paths` keywords are reserved and never treated as country codes. */
export function selectCountryFiles(all: string[], args: string[]): string[] {
  const codes = args.filter((a) => a !== 'all' && a !== 'paths');
  if (args.length === 0 || args.includes('all')) return all;
  if (codes.length === 0) return [];
  const wanted = new Set(codes.map((c) => `${c.toUpperCase()}.yaml`));
  return all.filter((f) => wanted.has(f));
}

/** Whether the args ask for learning-path images (`all`/no-args/`paths`). */
export function wantPaths(args: string[]): boolean {
  return args.length === 0 || args.includes('all') || args.includes('paths');
}

export async function loadCountryYaml(file: string): Promise<CountryContent> {
  const raw = await fs.readFile(path.join(COUNTRIES_DIR, file), 'utf8');
  return CountryContentSchema.parse(parseYaml(raw));
}

/** Authored learning paths, validated against the same schema the seed uses
 *  (no drift, no hand-rolled shape). A missing file → no paths. */
export async function loadLearningPaths(): Promise<
  ReturnType<typeof NewLearningPathContent.parse>[]
> {
  let raw: string;
  try {
    raw = await fs.readFile(PATHS_FILE, 'utf8');
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw err;
  }
  const parsed: unknown = JSON.parse(raw);
  if (!Array.isArray(parsed)) return [];
  return parsed.map((r) => NewLearningPathContent.parse(r));
}
