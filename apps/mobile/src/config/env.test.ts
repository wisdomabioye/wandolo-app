import { describe, expect, it } from 'vitest';
import { loadEnv } from './env';

describe('loadEnv', () => {
  it('defaults the content URL and treats an empty DSN as unset', () => {
    const env = loadEnv({ EXPO_PUBLIC_SENTRY_DSN: '' });
    expect(env.EXPO_PUBLIC_CONTENT_URL).toMatch(/\/v1$/);
    expect(env.EXPO_PUBLIC_SENTRY_DSN).toBeUndefined();
  });

  it('rejects a content URL that is not a URL', () => {
    expect(() => loadEnv({ EXPO_PUBLIC_CONTENT_URL: 'nope' })).toThrow(/Invalid env/);
  });
});
