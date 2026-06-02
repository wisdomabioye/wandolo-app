// Per-country (per-folder) image credits. Each image's attribution lives in a
// `_credits.json` CO-LOCATED with its binaries — e.g. a country's gallery/hero
// credits sit in `content/_images/countries/<code>/_credits.json`. That keeps
// everything for a country (the images + who took them) in one folder, which is
// where manual curation happens. The seed merges them all to apply attribution.

import { promises as fs } from 'node:fs';
import path from 'node:path';
import type { Credit } from './fetchBinaries.js';

/** The credits file co-located with an image key's folder, e.g.
 *  `countries/ng/gallery-1.jpg` → `<stagingDir>/countries/ng/_credits.json`. */
export function creditsFileForKey(stagingDir: string, key: string): string {
  return path.join(stagingDir, path.dirname(key), '_credits.json');
}

async function readCreditsFile(file: string): Promise<Record<string, Credit>> {
  try {
    const parsed: unknown = JSON.parse(await fs.readFile(file, 'utf8'));
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, Credit>) : {};
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return {};
    throw err;
  }
}

/** Write each credit into the `_credits.json` co-located with its image (merging
 *  with any entries already there, keyed by R2 key). */
export async function writeCreditsPerFolder(
  stagingDir: string,
  credits: readonly Credit[],
): Promise<void> {
  const byFile = new Map<string, Credit[]>();
  for (const c of credits) {
    const file = creditsFileForKey(stagingDir, c.key);
    const group = byFile.get(file);
    if (group) group.push(c);
    else byFile.set(file, [c]);
  }
  for (const [file, group] of byFile) {
    const merged = await readCreditsFile(file);
    for (const c of group) merged[c.key] = c;
    await fs.mkdir(path.dirname(file), { recursive: true });
    await fs.writeFile(file, `${JSON.stringify(merged, null, 2)}\n`, 'utf8');
  }
}

/** Merge every country's `_credits.json` (+ a legacy global `_credits.json` for
 *  back-compat) into one map keyed by R2 key — what the seed applies to gallery
 *  attribution. Absent dirs/files → those keys simply keep their authored value. */
export async function loadAllCountryCredits(stagingDir: string): Promise<Record<string, Credit>> {
  const out: Record<string, Credit> = {};
  // Legacy single global file (pre per-folder), if present.
  Object.assign(out, await readCreditsFile(path.join(stagingDir, '_credits.json')));

  const countriesDir = path.join(stagingDir, 'countries');
  let codes: string[];
  try {
    codes = await fs.readdir(countriesDir);
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return out;
    throw err;
  }
  for (const code of codes) {
    Object.assign(out, await readCreditsFile(path.join(countriesDir, code, '_credits.json')));
  }
  return out;
}
