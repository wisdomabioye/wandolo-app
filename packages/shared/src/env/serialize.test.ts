import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { serializeEnvExample, type EnvDoc } from './serialize';

describe('serializeEnvExample', () => {
  it('emits a section header, comments, and KEY= lines in schema order', () => {
    const schema = z.object({
      DATABASE_URL: z.string().optional(),
      REDIS_URL: z.string().optional(),
      PORT: z.coerce.number().default(4000),
    });
    const doc: EnvDoc<z.infer<typeof schema>> = {
      DATABASE_URL: { section: 'Database', comment: 'Postgres connection string.' },
      REDIS_URL: { section: 'Database' },
      PORT: { section: 'Server' },
    };

    const out = serializeEnvExample(schema, doc, { header: '# Test header' });

    expect(out).toContain('# Test header');
    // Database section grouped, with header once.
    expect(out.match(/# ─── Database /g)).toHaveLength(1);
    expect(out).toMatch(/# Postgres connection string\.\nDATABASE_URL=\n/);
    // Schema order preserved.
    expect(out.indexOf('DATABASE_URL=')).toBeLessThan(out.indexOf('REDIS_URL='));
    expect(out.indexOf('REDIS_URL=')).toBeLessThan(out.indexOf('PORT='));
    // Default surfaces.
    expect(out).toContain('PORT=4000');
    // No default → blank.
    expect(out).toContain('DATABASE_URL=\n');
    // File ends with single trailing newline.
    expect(out.endsWith('\n')).toBe(true);
    expect(out.endsWith('\n\n')).toBe(false);
  });

  it('emits multi-line comments with `#` prefix on each line', () => {
    const schema = z.object({ FOO: z.string().optional() });
    const doc: EnvDoc<z.infer<typeof schema>> = {
      FOO: { section: 'X', comment: 'line one\nline two' },
    };
    const out = serializeEnvExample(schema, doc);
    expect(out).toContain('# line one\n# line two\nFOO=');
  });

  it('renders blank comment lines as a bare `#`', () => {
    const schema = z.object({ FOO: z.string().optional() });
    const doc: EnvDoc<z.infer<typeof schema>> = {
      FOO: { section: 'X', comment: 'a\n\nb' },
    };
    const out = serializeEnvExample(schema, doc);
    expect(out).toMatch(/# a\n#\n# b\nFOO=/);
  });

  it('inserts a blank line between sections', () => {
    const schema = z.object({
      A: z.string().optional(),
      B: z.string().optional(),
    });
    const doc: EnvDoc<z.infer<typeof schema>> = {
      A: { section: 'First' },
      B: { section: 'Second' },
    };
    const out = serializeEnvExample(schema, doc);
    expect(out).toMatch(/A=\n\n# ─── Second /);
  });

  it('surfaces defaults through optional and nullable wrappers', () => {
    const schema = z.object({
      HOST: z.string().default('0.0.0.0').optional(),
      MODE: z.enum(['a', 'b']).default('a').nullable(),
    });
    const doc: EnvDoc<z.infer<typeof schema>> = {
      HOST: { section: 'X' },
      MODE: { section: 'X' },
    };
    const out = serializeEnvExample(schema, doc);
    expect(out).toContain('HOST=0.0.0.0');
    expect(out).toContain('MODE=a');
  });

  it('uses default section width when none given', () => {
    const schema = z.object({ A: z.string().optional() });
    const doc: EnvDoc<z.infer<typeof schema>> = { A: { section: 'X' } };
    const out = serializeEnvExample(schema, doc);
    // Default width 76 → at least 60 dashes after `# ─── X `.
    expect(out).toMatch(/# ─── X ─{60,}/);
  });

  it('respects a custom section width', () => {
    const schema = z.object({ A: z.string().optional() });
    const doc: EnvDoc<z.infer<typeof schema>> = { A: { section: 'X' } };
    const out = serializeEnvExample(schema, doc, { sectionWidth: 20 });
    // Width 20 → `# ─── X ` is 8 chars → 12 dashes.
    expect(out).toContain('# ─── X ────────────');
  });

  it('throws if a runtime-built schema slips past the type-check with a missing doc entry', () => {
    const schema = z.object({
      KNOWN: z.string().optional(),
      RUNTIME_ADDED: z.string().optional(),
    });
    // Cast intentionally — simulates a runtime-built schema where TS can't
    // enforce EnvDoc completeness.
    const doc = { KNOWN: { section: 'X' } } as unknown as EnvDoc<z.infer<typeof schema>>;
    expect(() => serializeEnvExample(schema, doc)).toThrow(/missing doc entry for "RUNTIME_ADDED"/);
  });

  it('uses the default header banner when none is provided', () => {
    const schema = z.object({ A: z.string().optional() });
    const doc: EnvDoc<z.infer<typeof schema>> = { A: { section: 'X' } };
    const out = serializeEnvExample(schema, doc);
    expect(out).toContain('AUTO-GENERATED');
    expect(out).toContain('pnpm env:example');
  });
});
