// Generate a per-package `.env.example` from its Zod env schema + a sidecar
// section/comment map. Pattern mirrors `content:schema` for country YAML:
// Zod is the source of truth → CLI regenerates → drift-guard test catches
// divergence in CI.
//
// Why a sidecar map (instead of `.describe()` on each field): keeps the
// schema clean of formatting concerns and lets TypeScript enforce that
// EVERY field has a doc entry (`Record<keyof Env, EnvFieldDoc>`).

import { z } from 'zod';

/** Documentation for one env var. `comment` lines render above the `KEY=` line. */
export interface EnvFieldDoc {
  /** Section heading. Consecutive fields with the same section group under one header. */
  section: string;
  /** Optional human-readable explanation. Multi-line — each `\n` becomes a `# ` line. */
  comment?: string;
}

/** Compile-time-checked map of every field in an env schema to its doc. */
export type EnvDoc<T extends Record<string, unknown>> = {
  [K in keyof T]-?: EnvFieldDoc;
};

export interface SerializeEnvOptions {
  /** Header comment at the top of the file. Defaults to a generic banner. */
  header?: string;
  /** Section header style. Default: `# ─── <Name> ───────...` (76 cols total). */
  sectionWidth?: number;
}

const DEFAULT_HEADER = [
  '# AUTO-GENERATED from the package EnvSchema by `pnpm env:example`.',
  '# Edit the schema + ENV_SECTIONS in src/config/env.ts, then regenerate.',
  '# A drift-guard test fails CI if this file diverges from the schema.',
].join('\n');

const SECTION_WIDTH = 76;

/** Extract a default value from a Zod schema field, if one is set. Returns `undefined` if none. */
function extractDefault(field: z.ZodTypeAny): string | undefined {
  // Walk through ZodOptional / ZodNullable wrappers.
  let inner: z.ZodTypeAny = field;
  while (
    inner instanceof z.ZodOptional ||
    inner instanceof z.ZodNullable
  ) {
    inner = inner.unwrap();
  }
  if (inner instanceof z.ZodDefault) {
    const def = inner._def.defaultValue();
    return def === undefined || def === null ? undefined : String(def);
  }
  return undefined;
}

function formatSectionHeader(name: string, width: number): string {
  // `# ─── Name ──────────...` — total target width `width`.
  const prefix = `# ─── ${name} `;
  const padCount = Math.max(3, width - prefix.length);
  return prefix + '─'.repeat(padCount);
}

function formatComment(comment: string): string[] {
  return comment.split('\n').map((line) => (line.length === 0 ? '#' : `# ${line}`));
}

/**
 * Serialize a Zod object schema + section sidecar into a `.env.example` string.
 *
 * Field order follows `Object.keys(schema.shape)` (Zod preserves insertion order).
 * Sidecar entries MUST cover every key — TypeScript catches gaps at compile time
 * via `EnvDoc<T>`. Defaults defined in the schema are surfaced as `KEY=<default>`.
 */
export function serializeEnvExample<T extends z.ZodRawShape>(
  schema: z.ZodObject<T>,
  doc: EnvDoc<z.infer<typeof schema>>,
  opts: SerializeEnvOptions = {},
): string {
  const header = opts.header ?? DEFAULT_HEADER;
  const width = opts.sectionWidth ?? SECTION_WIDTH;

  const lines: string[] = [header, ''];
  let currentSection: string | null = null;

  for (const key of Object.keys(schema.shape)) {
    const fieldDoc = doc[key as keyof typeof doc];
    if (!fieldDoc) {
      // Should be unreachable thanks to EnvDoc<T> but fail loud if a runtime
      // schema is built dynamically and slips past the type checker.
      throw new Error(`serializeEnvExample: missing doc entry for "${key}"`);
    }
    if (fieldDoc.section !== currentSection) {
      if (currentSection !== null) lines.push('');
      lines.push(formatSectionHeader(fieldDoc.section, width));
      currentSection = fieldDoc.section;
    }
    if (fieldDoc.comment) lines.push(...formatComment(fieldDoc.comment));
    // `key` came from Object.keys(schema.shape) so lookup is always defined;
    // the cast satisfies `noUncheckedIndexedAccess`.
    const field = schema.shape[key] as z.ZodTypeAny;
    const def = extractDefault(field);
    lines.push(`${key}=${def ?? ''}`);
  }

  return lines.join('\n') + '\n';
}
