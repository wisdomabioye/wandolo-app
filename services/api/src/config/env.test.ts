import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BRAND, url } from '@wandolo/config';
import {
  corsAllowedOrigins,
  loadEnv,
  resetEnvCache,
  requireAppleConfig,
  requireGoogleClientIds,
  requireJwtSecret,
} from './env.js';

beforeEach(() => {
  resetEnvCache();
});

// ─── loadEnv (pure) ─────────────────────────────────────────────────────────

describe('loadEnv', () => {
  it('parses a minimal env (all auth vars empty)', () => {
    const env = loadEnv({
      NODE_ENV: 'development',
      PORT: '4000',
    });
    expect(env.NODE_ENV).toBe('development');
    expect(env.PORT).toBe(4000);
    expect(env.JWT_SECRET).toBeUndefined();
  });

  it('coerces PORT from string', () => {
    const env = loadEnv({ PORT: '8080' });
    expect(env.PORT).toBe(8080);
    expect(typeof env.PORT).toBe('number');
  });

  it('defaults PORT to 4000 when unset', () => {
    expect(loadEnv({}).PORT).toBe(4000);
  });

  it('defaults POSTHOG_HOST when unset', () => {
    expect(loadEnv({}).POSTHOG_HOST).toBe('https://app.posthog.com');
  });

  it('treats empty-string values as undefined (matches `.env` empty line semantics)', () => {
    const env = loadEnv({ JWT_SECRET: '' });
    expect(env.JWT_SECRET).toBeUndefined();
  });

  it('rejects invalid NODE_ENV', () => {
    expect(() => loadEnv({ NODE_ENV: 'staging-2' })).toThrow(/Invalid env/);
  });

  it('rejects PORT out of range', () => {
    expect(() => loadEnv({ PORT: '0' })).toThrow(/Invalid env/);
    expect(() => loadEnv({ PORT: '99999' })).toThrow(/Invalid env/);
  });

  it('rejects JWT_SECRET shorter than 32 chars (when provided)', () => {
    expect(() => loadEnv({ JWT_SECRET: 'too-short' })).toThrow(/JWT_SECRET/);
  });

  it('accepts a 32+ char JWT_SECRET', () => {
    const secret = 'a'.repeat(32);
    expect(loadEnv({ JWT_SECRET: secret }).JWT_SECRET).toBe(secret);
  });
});

// ─── requireJwtSecret ───────────────────────────────────────────────────────

describe('requireJwtSecret', () => {
  it('throws a helpful message when JWT_SECRET is unset', () => {
    // Use the process.env path — resetEnvCache + a temp unset works because
    // the existing process env already has JWT_SECRET as empty string (treated
    // as undefined per loadEnv).
    const original = process.env.JWT_SECRET;
    delete process.env.JWT_SECRET;
    resetEnvCache();
    try {
      expect(() => requireJwtSecret()).toThrow(/JWT_SECRET is not set/);
    } finally {
      if (original !== undefined) process.env.JWT_SECRET = original;
    }
  });

  it('returns the secret when present', () => {
    const original = process.env.JWT_SECRET;
    process.env.JWT_SECRET = 'b'.repeat(40);
    resetEnvCache();
    try {
      expect(requireJwtSecret()).toBe('b'.repeat(40));
    } finally {
      if (original === undefined) delete process.env.JWT_SECRET;
      else process.env.JWT_SECRET = original;
    }
  });
});

// ─── requireGoogleClientIds ────────────────────────────────────────────────

describe('requireGoogleClientIds', () => {
  function withEnv(values: Record<string, string | undefined>, fn: () => void): void {
    const keys = ['GOOGLE_IOS_CLIENT_ID', 'GOOGLE_ANDROID_CLIENT_ID', 'GOOGLE_WEB_CLIENT_ID'];
    const originals = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
    for (const k of keys) delete process.env[k];
    for (const [k, v] of Object.entries(values)) {
      if (v !== undefined) process.env[k] = v;
    }
    resetEnvCache();
    try {
      fn();
    } finally {
      for (const k of keys) {
        if (originals[k] === undefined) delete process.env[k];
        else process.env[k] = originals[k]!;
      }
      resetEnvCache();
    }
  }

  it('lists every missing var', () => {
    withEnv({}, () => {
      expect(() => requireGoogleClientIds()).toThrow(
        /GOOGLE_IOS_CLIENT_ID.*GOOGLE_ANDROID_CLIENT_ID.*GOOGLE_WEB_CLIENT_ID/s,
      );
    });
  });

  it('lists only the missing var when others are present', () => {
    withEnv(
      {
        GOOGLE_IOS_CLIENT_ID: 'ios.apps.googleusercontent.com',
        GOOGLE_WEB_CLIENT_ID: 'web.apps.googleusercontent.com',
      },
      () => {
        expect(() => requireGoogleClientIds()).toThrow(
          /Missing: GOOGLE_ANDROID_CLIENT_ID$/m,
        );
      },
    );
  });

  it('returns the three client IDs when all are set', () => {
    withEnv(
      {
        GOOGLE_IOS_CLIENT_ID: 'ios.example',
        GOOGLE_ANDROID_CLIENT_ID: 'android.example',
        GOOGLE_WEB_CLIENT_ID: 'web.example',
      },
      () => {
        expect(requireGoogleClientIds()).toEqual({
          iosClientId: 'ios.example',
          androidClientId: 'android.example',
          webClientId: 'web.example',
        });
      },
    );
  });
});

// ─── requireAppleConfig ────────────────────────────────────────────────────

describe('requireAppleConfig', () => {
  function withEnv(values: Record<string, string | undefined>, fn: () => void): void {
    const keys = ['APPLE_TEAM_ID', 'APPLE_SERVICE_ID', 'APPLE_KEY_ID', 'APPLE_PRIVATE_KEY_BASE64'];
    const originals = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
    for (const k of keys) delete process.env[k];
    for (const [k, v] of Object.entries(values)) {
      if (v !== undefined) process.env[k] = v;
    }
    resetEnvCache();
    try {
      fn();
    } finally {
      for (const k of keys) {
        if (originals[k] === undefined) delete process.env[k];
        else process.env[k] = originals[k]!;
      }
      resetEnvCache();
    }
  }

  it('lists every missing var', () => {
    withEnv({}, () => {
      expect(() => requireAppleConfig()).toThrow(/Missing: APPLE_TEAM_ID.*APPLE_PRIVATE_KEY_BASE64/);
    });
  });

  it('rejects a non-PEM base64 string', () => {
    withEnv(
      {
        APPLE_TEAM_ID: 'AAAA1234',
        APPLE_SERVICE_ID: 'app.wandolo.signin',
        APPLE_KEY_ID: 'KEY1234567',
        // base64 of "not a real key"
        APPLE_PRIVATE_KEY_BASE64: Buffer.from('not a real key').toString('base64'),
      },
      () => {
        expect(() => requireAppleConfig()).toThrow(/does not look like a PEM private key/);
      },
    );
  });

  it('decodes a base64-encoded PEM key and returns the parsed config', () => {
    const pem = '-----BEGIN PRIVATE KEY-----\nfakekey\n-----END PRIVATE KEY-----\n';
    withEnv(
      {
        APPLE_TEAM_ID: 'AAAA1234',
        APPLE_SERVICE_ID: 'app.wandolo.signin',
        APPLE_KEY_ID: 'KEY1234567',
        APPLE_PRIVATE_KEY_BASE64: Buffer.from(pem).toString('base64'),
      },
      () => {
        const cfg = requireAppleConfig();
        expect(cfg).toEqual({
          teamId: 'AAAA1234',
          serviceId: 'app.wandolo.signin',
          keyId: 'KEY1234567',
          privateKey: pem,
        });
      },
    );
  });
});

// ─── corsAllowedOrigins (Q-02) ──────────────────────────────────────────────

describe('corsAllowedOrigins', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    resetEnvCache();
  });

  const webOrigin = url(BRAND.webDomain);
  const adminOrigin = url(BRAND.adminDomain);

  it('always includes the first-party web + admin origins', () => {
    vi.stubEnv('CORS_ALLOWED_ORIGINS', '');
    resetEnvCache();
    const origins = corsAllowedOrigins();
    expect(origins).toContain(webOrigin);
    expect(origins).toContain(adminOrigin);
    expect(origins).toHaveLength(2);
  });

  it('appends and trims comma-separated extras', () => {
    vi.stubEnv('CORS_ALLOWED_ORIGINS', 'https://preview.wandolo.com, https://staging.wandolo.com');
    resetEnvCache();
    const origins = corsAllowedOrigins();
    expect(origins).toContain('https://preview.wandolo.com');
    expect(origins).toContain('https://staging.wandolo.com');
    expect(origins).toHaveLength(4);
  });

  it('de-duplicates an extra that repeats a first-party origin', () => {
    vi.stubEnv('CORS_ALLOWED_ORIGINS', `${webOrigin},https://extra.example.com`);
    resetEnvCache();
    const origins = corsAllowedOrigins();
    expect(origins.filter((o) => o === webOrigin)).toHaveLength(1);
    expect(origins).toContain('https://extra.example.com');
  });

  it('ignores blank entries from trailing/double commas', () => {
    vi.stubEnv('CORS_ALLOWED_ORIGINS', 'https://a.example.com,, ,');
    resetEnvCache();
    const origins = corsAllowedOrigins();
    expect(origins).toEqual([webOrigin, adminOrigin, 'https://a.example.com']);
  });
});
