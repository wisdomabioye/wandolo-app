import { describe, expect, it } from 'vitest';
import { diffEnvKeys, formatEnvDiff, parseEnvKeys } from './diff';

describe('parseEnvKeys', () => {
  it('returns the declared key names', () => {
    const src = 'FOO=1\nBAR=\nBAZ=qux';
    expect(parseEnvKeys(src)).toEqual(new Set(['FOO', 'BAR', 'BAZ']));
  });

  it('ignores comments and blank lines', () => {
    const src = '# a comment\n\nFOO=1\n# another\nBAR=2\n';
    expect(parseEnvKeys(src)).toEqual(new Set(['FOO', 'BAR']));
  });

  it('ignores malformed lines (no `=` or leading `=`)', () => {
    const src = 'OK=1\nBROKEN\n=alsoBroken\nFINE=2';
    expect(parseEnvKeys(src)).toEqual(new Set(['OK', 'FINE']));
  });

  it('trims whitespace around the key', () => {
    const src = '  PADDED  =1';
    expect(parseEnvKeys(src)).toEqual(new Set(['PADDED']));
  });
});

describe('diffEnvKeys', () => {
  it('reports keys present in example but missing from actual', () => {
    const actual = 'A=1';
    const example = 'A=\nB=\nC=';
    const diff = diffEnvKeys(actual, example);
    expect(diff.missing).toEqual(['B', 'C']);
    expect(diff.extra).toEqual([]);
  });

  it('reports keys present in actual but absent from example', () => {
    const actual = 'A=1\nLEGACY=oldvalue';
    const example = 'A=';
    const diff = diffEnvKeys(actual, example);
    expect(diff.missing).toEqual([]);
    expect(diff.extra).toEqual(['LEGACY']);
  });

  it('returns sorted output for deterministic diffs', () => {
    const actual = '';
    const example = 'Z=\nA=\nM=';
    expect(diffEnvKeys(actual, example).missing).toEqual(['A', 'M', 'Z']);
  });

  it('returns empty arrays when key sets match exactly', () => {
    const src = 'A=\nB=\nC=';
    expect(diffEnvKeys(src, src)).toEqual({ missing: [], extra: [] });
  });
});

describe('formatEnvDiff', () => {
  it('returns null when there is no drift', () => {
    expect(formatEnvDiff({ missing: [], extra: [] }, 'api')).toBeNull();
  });

  it('formats a missing-only diff', () => {
    const out = formatEnvDiff({ missing: ['NEW_KEY'], extra: [] }, 'api');
    expect(out).toContain('api:');
    expect(out).toContain('missing (in example, not in .env): NEW_KEY');
    expect(out).not.toContain('extra');
  });

  it('formats an extra-only diff', () => {
    const out = formatEnvDiff({ missing: [], extra: ['OLD_KEY'] }, 'mobile');
    expect(out).toContain('mobile:');
    expect(out).toContain('extra   (in .env, not in example): OLD_KEY');
    expect(out).not.toContain('missing');
  });

  it('formats both directions', () => {
    const out = formatEnvDiff({ missing: ['A'], extra: ['B'] }, 'web');
    expect(out).toContain('missing');
    expect(out).toContain('extra');
  });
});
