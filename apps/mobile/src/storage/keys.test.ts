import { describe, expect, it } from 'vitest';
import { MMKV_INSTANCE_ID, MMKV_KEYS, SECURE_KEYS } from './keys';

describe('MMKV_INSTANCE_ID', () => {
  it('is a non-empty string', () => {
    expect(typeof MMKV_INSTANCE_ID).toBe('string');
    expect(MMKV_INSTANCE_ID.length).toBeGreaterThan(0);
  });
});

describe('SECURE_KEYS', () => {
  it('every value is unique', () => {
    const values = Object.values(SECURE_KEYS);
    expect(new Set(values).size).toBe(values.length);
  });

  it('every value is namespaced "secure.<entity>"', () => {
    for (const v of Object.values(SECURE_KEYS)) {
      expect(v).toMatch(/^secure\.[a-z0-9-]+$/);
    }
  });

  // expo-secure-store throws on any char outside this set ("Invalid key
  // provided to SecureStore"). Asserted here so the constraint can't drift
  // back in (the previous `secure:` convention shipped a runtime crash).
  it('every value uses only SecureStore-allowed chars [A-Za-z0-9._-]', () => {
    for (const v of Object.values(SECURE_KEYS)) {
      expect(v).toMatch(/^[A-Za-z0-9._-]+$/);
    }
  });
});

describe('MMKV_KEYS', () => {
  it('every value is unique', () => {
    const values = Object.values(MMKV_KEYS);
    expect(new Set(values).size).toBe(values.length);
  });

  it('values use the "<namespace>:<entity>" convention', () => {
    for (const v of Object.values(MMKV_KEYS)) {
      expect(v).toMatch(/^[a-z]+:[a-z0-9-]+$/);
    }
  });

  it('does not overlap with SECURE_KEYS', () => {
    const overlap = Object.values(MMKV_KEYS).filter((v) =>
      Object.values(SECURE_KEYS).includes(v as never),
    );
    expect(overlap).toHaveLength(0);
  });
});
