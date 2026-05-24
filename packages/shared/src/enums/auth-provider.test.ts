import { describe, it, expect } from 'vitest';
import { AUTH_PROVIDERS, OAUTH_AUTH_PROVIDERS } from './auth-provider';

describe('AUTH_PROVIDERS', () => {
  it('has the 3 V1 values', () => {
    expect(AUTH_PROVIDERS).toEqual(['anonymous', 'google', 'apple']);
  });

  it('has no duplicates', () => {
    expect(new Set(AUTH_PROVIDERS).size).toBe(AUTH_PROVIDERS.length);
  });
});

describe('OAUTH_AUTH_PROVIDERS', () => {
  it('excludes anonymous', () => {
    expect(OAUTH_AUTH_PROVIDERS).not.toContain('anonymous');
  });

  it('every entry is a valid AUTH_PROVIDERS entry', () => {
    for (const p of OAUTH_AUTH_PROVIDERS) {
      expect(AUTH_PROVIDERS).toContain(p);
    }
  });
});
