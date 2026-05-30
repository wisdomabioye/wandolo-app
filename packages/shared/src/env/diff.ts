// Diff a developer's actual `.env` against the canonical `.env.example`.
// Used by `pnpm doctor:env` to catch the OTHER drift direction: dev forgets
// to copy a newly-added key from `.env.example` to their local `.env` and
// then debugs a "missing config" issue at runtime.
//
// Pure key-set diff — values are intentionally NOT compared (dev values
// legitimately differ from the empty example). Lines starting with `#` and
// blank lines are ignored.

export interface EnvDiff {
  /** Keys in example but missing from `.env` (most common drift). */
  missing: string[];
  /** Keys in `.env` that are no longer in the example (typo / removed var). */
  extra: string[];
}

/** Parse a `.env`-style file into a set of declared keys. */
export function parseEnvKeys(source: string): Set<string> {
  const keys = new Set<string>();
  for (const rawLine of source.split('\n')) {
    const line = rawLine.trim();
    if (line.length === 0 || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq <= 0) continue;
    keys.add(line.slice(0, eq).trim());
  }
  return keys;
}

/** Diff two `.env`-format strings by key. */
export function diffEnvKeys(actualSource: string, exampleSource: string): EnvDiff {
  const actual = parseEnvKeys(actualSource);
  const expected = parseEnvKeys(exampleSource);
  const missing: string[] = [];
  const extra: string[] = [];
  for (const k of expected) if (!actual.has(k)) missing.push(k);
  for (const k of actual) if (!expected.has(k)) extra.push(k);
  return { missing: missing.sort(), extra: extra.sort() };
}

/** Pretty-print a diff for a CLI report. Returns null if no drift. */
export function formatEnvDiff(diff: EnvDiff, label: string): string | null {
  if (diff.missing.length === 0 && diff.extra.length === 0) return null;
  const lines = [`${label}:`];
  if (diff.missing.length > 0) {
    lines.push(`  missing (in example, not in .env): ${diff.missing.join(', ')}`);
  }
  if (diff.extra.length > 0) {
    lines.push(`  extra   (in .env, not in example): ${diff.extra.join(', ')}`);
  }
  return lines.join('\n');
}
