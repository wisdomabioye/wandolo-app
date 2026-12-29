import { describe, expect, it } from 'vitest';
import type { AtlasEntry } from '@wandolo/shared';
import { poolOf, scopeOf } from './scope';

const entry = (code: string, continent: AtlasEntry['continent']) =>
  [code, { code, name: code, continent, flagUrl: '' }] as const;

describe('trainer scope', () => {
  it('falls back to the world for anything unknown', () => {
    expect(scopeOf('Africa')).toBe('Africa');
    expect(scopeOf('Narnia')).toBe('world');
    expect(scopeOf(undefined)).toBe('world');
  });

  it('draws from one continent or all of them', () => {
    const entries = new Map([entry('NG', 'Africa'), entry('JP', 'Asia')]);
    const onMap = new Map([...entries.keys()].map((code) => [code, true]));
    expect(poolOf(entries, 'Asia', onMap).map((e) => e.code)).toEqual(['JP']);
    expect(poolOf(entries, 'world', onMap)).toHaveLength(2);
    expect(poolOf(entries, 'world', new Map([['NG', true]]))).toHaveLength(1);
  });
});
