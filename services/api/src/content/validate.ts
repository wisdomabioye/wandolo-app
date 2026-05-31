// E-01 — `content:validate` logic. Walks `content/countries/*.yaml`, parses
// each, validates against the shared `CountryContentSchema`, and reports
// failures grouped by file with the exact field path. Pure + testable; the
// process entry (exit codes, console) lives in `validate.cli.ts`.

import { promises as fs } from 'node:fs';
import path from 'node:path';
import { parse as parseYaml } from 'yaml';
import { CountryContentSchema } from '@wandolo/shared';

export interface FileValidation {
  file: string;
  ok: boolean;
  /** `field.path: message` lines; empty when ok. */
  errors: string[];
}

export interface ValidateReport {
  results: FileValidation[];
  ok: boolean;
}

/** Validate one YAML document's text. Field paths mirror the envelope format. */
export function validateCountryYaml(raw: string): FileValidation['errors'] {
  let doc: unknown;
  try {
    doc = parseYaml(raw);
  } catch (err) {
    return [`(yaml): ${err instanceof Error ? err.message : String(err)}`];
  }
  const parsed = CountryContentSchema.safeParse(doc);
  if (parsed.success) return [];
  return parsed.error.issues.map(
    (i) => `${i.path.join('.') || '(root)'}: ${i.message}`,
  );
}

/** List authoring YAMLs in a directory (sorted; `.yaml` only, incl. `_*`). */
export async function listContentYamls(dir: string): Promise<string[]> {
  const entries = await fs.readdir(dir);
  return entries.filter((f) => f.endsWith('.yaml')).sort();
}

/** Validate every YAML file under `dir`. */
export async function validateContentDir(dir: string): Promise<ValidateReport> {
  const files = await listContentYamls(dir);
  const results: FileValidation[] = [];
  for (const file of files) {
    const raw = await fs.readFile(path.join(dir, file), 'utf8');
    const errors = validateCountryYaml(raw);
    results.push({ file, ok: errors.length === 0, errors });
  }
  return { results, ok: results.every((r) => r.ok) };
}

/** Human-readable report, failures grouped by file. */
export function formatReport(report: ValidateReport): string {
  const lines: string[] = [];
  let pass = 0;
  for (const r of report.results) {
    if (r.ok) {
      pass += 1;
      continue;
    }
    lines.push(`✗ ${r.file}`);
    for (const e of r.errors) lines.push(`    ${e}`);
  }
  lines.push('');
  lines.push(`${pass}/${report.results.length} files valid.`);
  return lines.join('\n');
}
