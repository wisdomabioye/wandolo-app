import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { getEnv, loadEnv, resetEnvCache } from './env';

beforeEach(() => {
  resetEnvCache();
});

afterEach(() => {
  resetEnvCache();
});

describe('loadEnv', () => {
  it('applies defaults when keys are absent', () => {
    const env = loadEnv({});
    expect(env.EXPO_PUBLIC_API_URL).toBe('http://localhost:4000');
    expect(env.EXPO_PUBLIC_POSTHOG_HOST).toBe('https://app.posthog.com');
  });

  it('treats empty-string values as undefined so defaults still apply', () => {
    const env = loadEnv({
      EXPO_PUBLIC_API_URL: '',
      EXPO_PUBLIC_POSTHOG_HOST: '',
    });
    expect(env.EXPO_PUBLIC_API_URL).toBe('http://localhost:4000');
    expect(env.EXPO_PUBLIC_POSTHOG_HOST).toBe('https://app.posthog.com');
  });

  it('reads explicit values when provided', () => {
    const env = loadEnv({
      EXPO_PUBLIC_API_URL: 'https://api.example.com',
      EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID: 'abc.apps.googleusercontent.com',
      EXPO_PUBLIC_SENTRY_DSN: 'https://x@y.ingest.sentry.io/1',
    });
    expect(env.EXPO_PUBLIC_API_URL).toBe('https://api.example.com');
    expect(env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID).toBe('abc.apps.googleusercontent.com');
    expect(env.EXPO_PUBLIC_SENTRY_DSN).toBe('https://x@y.ingest.sentry.io/1');
  });

  it('leaves optional unfilled keys undefined', () => {
    const env = loadEnv({});
    expect(env.EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID).toBeUndefined();
    expect(env.EXPO_PUBLIC_SENTRY_DSN).toBeUndefined();
    expect(env.EXPO_PUBLIC_POSTHOG_KEY).toBeUndefined();
  });
});

describe('getEnv', () => {
  it('caches the parsed env across calls', () => {
    const a = getEnv();
    const b = getEnv();
    expect(a).toBe(b); // identity, not deep-equal
  });

  it('re-parses after resetEnvCache', () => {
    const a = getEnv();
    resetEnvCache();
    const b = getEnv();
    expect(a).not.toBe(b); // fresh object
    expect(a).toEqual(b); // same values
  });
});
