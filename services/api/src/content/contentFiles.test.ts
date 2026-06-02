import { describe, expect, it } from 'vitest';
import { selectCountryFiles, wantPaths } from './contentFiles.js';

const ALL = ['AR.yaml', 'NG.yaml', 'US.yaml'];

describe('selectCountryFiles', () => {
  it('returns every country for no args or `all`', () => {
    expect(selectCountryFiles(ALL, [])).toEqual(ALL);
    expect(selectCountryFiles(ALL, ['all'])).toEqual(ALL);
  });
  it('returns the named codes (case-insensitive), ignoring unknowns', () => {
    expect(selectCountryFiles(ALL, ['ng'])).toEqual(['NG.yaml']);
    expect(selectCountryFiles(ALL, ['NG', 'us'])).toEqual(['NG.yaml', 'US.yaml']);
    expect(selectCountryFiles(ALL, ['zz'])).toEqual([]);
  });
  it('returns no countries when only `paths` is given', () => {
    expect(selectCountryFiles(ALL, ['paths'])).toEqual([]);
  });
  it('combines a code with `paths` (the code still selects its country)', () => {
    expect(selectCountryFiles(ALL, ['ng', 'paths'])).toEqual(['NG.yaml']);
  });
});

describe('wantPaths', () => {
  it('is true for no args, `all`, or `paths`; false for country-only args', () => {
    expect(wantPaths([])).toBe(true);
    expect(wantPaths(['all'])).toBe(true);
    expect(wantPaths(['paths'])).toBe(true);
    expect(wantPaths(['ng', 'paths'])).toBe(true);
    expect(wantPaths(['ng'])).toBe(false);
    expect(wantPaths(['ng', 'us'])).toBe(false);
  });
});
