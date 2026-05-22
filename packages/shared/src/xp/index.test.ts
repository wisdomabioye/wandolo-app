import { describe, it, expect } from 'vitest';
import { xpFor, levelFor } from './index';

describe('xp stubs (I-01 / I-02 will replace these)', () => {
  it('xpFor throws with a stage reference so callers fail loudly', () => {
    expect(() => xpFor('EXPLORE_NEW')).toThrowError(/I-01/);
  });

  it('levelFor throws with a stage reference', () => {
    expect(() => levelFor(100)).toThrowError(/I-02/);
  });

  it('the stub signature accepts a string (placeholder, not the final type)', () => {
    expect(() => xpFor('arbitrary')).toThrowError(/not implemented/);
  });
});
