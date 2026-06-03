import { describe, expect, it } from 'vitest';
import { queryKeys } from './keys';

describe('queryKeys.countries.list — continent normalization (F-12)', () => {
  it('produces an identical key for the same continent SET regardless of toggle order', () => {
    const a = queryKeys.countries.list({ continent: ['Asia', 'Africa'], search: 'x' });
    const b = queryKeys.countries.list({ continent: ['Africa', 'Asia'], search: 'x' });
    expect(a).toEqual(b);
  });

  it('collapses an empty / absent continent filter to the same key (null, not [])', () => {
    expect(queryKeys.countries.list({ continent: [] })).toEqual(queryKeys.countries.list({}));
  });

  it('keys differ when the continent set actually differs', () => {
    const a = queryKeys.countries.list({ continent: ['Africa'] });
    const b = queryKeys.countries.list({ continent: ['Africa', 'Asia'] });
    expect(a).not.toEqual(b);
  });
});
