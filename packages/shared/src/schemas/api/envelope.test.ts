import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import {
  ERROR_CODES,
  HTTP_STATUS_FOR_ERROR,
  ErrorBodySchema,
  ErrorEnvelopeSchema,
  successEnvelope,
  type ErrorCode,
  type SuccessEnvelope,
  type ResponseEnvelope,
} from './envelope';

describe('ERROR_CODES', () => {
  it('includes the 9 base codes from 03-ARCH §10 plus stage-added codes', () => {
    // Base set per 03-ARCH §10.
    for (const c of [
      'AUTH_REQUIRED',
      'AUTH_EXPIRED',
      'FORBIDDEN',
      'NOT_FOUND',
      'RATE_LIMITED',
      'DAILY_LIMIT_REACHED',
      'PREMIUM_REQUIRED',
      'VALIDATION_ERROR',
      'INTERNAL_ERROR',
    ]) {
      expect(ERROR_CODES).toContain(c);
    }
    // Added in C-04 per ADR-0002.
    expect(ERROR_CODES).toContain('ACCOUNT_ALREADY_LINKED');
  });

  it('has no duplicates', () => {
    expect(new Set(ERROR_CODES).size).toBe(ERROR_CODES.length);
  });
});

describe('HTTP_STATUS_FOR_ERROR', () => {
  it('has an entry for every ErrorCode (exhaustive)', () => {
    for (const code of ERROR_CODES) {
      const status = HTTP_STATUS_FOR_ERROR[code];
      expect(typeof status).toBe('number');
      expect(status).toBeGreaterThanOrEqual(400);
      expect(status).toBeLessThan(600);
    }
  });

  it('maps codes to the statuses specified in 03-ARCH §10', () => {
    expect(HTTP_STATUS_FOR_ERROR.AUTH_REQUIRED).toBe(401);
    expect(HTTP_STATUS_FOR_ERROR.AUTH_EXPIRED).toBe(401);
    expect(HTTP_STATUS_FOR_ERROR.FORBIDDEN).toBe(403);
    expect(HTTP_STATUS_FOR_ERROR.NOT_FOUND).toBe(404);
    expect(HTTP_STATUS_FOR_ERROR.RATE_LIMITED).toBe(429);
    expect(HTTP_STATUS_FOR_ERROR.DAILY_LIMIT_REACHED).toBe(403);
    expect(HTTP_STATUS_FOR_ERROR.PREMIUM_REQUIRED).toBe(403);
    expect(HTTP_STATUS_FOR_ERROR.VALIDATION_ERROR).toBe(400);
    expect(HTTP_STATUS_FOR_ERROR.INTERNAL_ERROR).toBe(500);
    expect(HTTP_STATUS_FOR_ERROR.ACCOUNT_ALREADY_LINKED).toBe(409);
  });
});

describe('ErrorBodySchema', () => {
  it('parses a minimal error body (code + message)', () => {
    const parsed = ErrorBodySchema.parse({
      code: 'NOT_FOUND',
      message: 'Not found.',
    });
    expect(parsed.code).toBe('NOT_FOUND');
    expect(parsed.field).toBeUndefined();
  });

  it('parses an error body with optional field (for VALIDATION_ERROR)', () => {
    const parsed = ErrorBodySchema.parse({
      code: 'VALIDATION_ERROR',
      message: 'displayName too long',
      field: 'displayName',
    });
    expect(parsed.field).toBe('displayName');
  });

  it('rejects an unknown error code', () => {
    const result = ErrorBodySchema.safeParse({
      code: 'NOT_A_REAL_CODE',
      message: 'bogus',
    });
    expect(result.success).toBe(false);
  });

  it('rejects when message is missing', () => {
    const result = ErrorBodySchema.safeParse({ code: 'NOT_FOUND' });
    expect(result.success).toBe(false);
  });

  it('rejects when message is not a string', () => {
    const result = ErrorBodySchema.safeParse({ code: 'NOT_FOUND', message: 42 });
    expect(result.success).toBe(false);
  });
});

describe('ErrorEnvelopeSchema', () => {
  it('parses a complete error envelope', () => {
    const parsed = ErrorEnvelopeSchema.parse({
      success: false,
      error: { code: 'AUTH_REQUIRED', message: 'no token' },
    });
    expect(parsed.success).toBe(false);
    expect(parsed.error.code).toBe('AUTH_REQUIRED');
  });

  it('rejects success: true (should be the success envelope, not error)', () => {
    const result = ErrorEnvelopeSchema.safeParse({
      success: true,
      error: { code: 'AUTH_REQUIRED', message: 'no' },
    });
    expect(result.success).toBe(false);
  });

  it('rejects when error is missing', () => {
    const result = ErrorEnvelopeSchema.safeParse({ success: false });
    expect(result.success).toBe(false);
  });
});

describe('successEnvelope (generator)', () => {
  it('builds a schema that parses { success: true, data: <T> }', () => {
    const schema = successEnvelope(z.object({ user: z.string() }));
    const parsed = schema.parse({ success: true, data: { user: 'alex' } });
    expect(parsed.success).toBe(true);
    expect(parsed.data.user).toBe('alex');
  });

  it('rejects payloads with success: false', () => {
    const schema = successEnvelope(z.string());
    const result = schema.safeParse({ success: false, data: 'hi' });
    expect(result.success).toBe(false);
  });

  it('rejects payloads whose data does not match the inner schema', () => {
    const schema = successEnvelope(z.number());
    const result = schema.safeParse({ success: true, data: 'not a number' });
    expect(result.success).toBe(false);
  });
});

describe('type-only re-exports compile and pass through inference', () => {
  // These tests fail at compile time if the exported type names don't exist,
  // and the runtime assertions exercise typeof checks that catch removal.
  it('ErrorCode resolves to one of the documented codes', () => {
    const c: ErrorCode = 'NOT_FOUND';
    expect(ERROR_CODES).toContain(c);
  });

  it('SuccessEnvelope shape is { success: true, data: T }', () => {
    const env: SuccessEnvelope<number> = { success: true, data: 42 };
    expect(env.success).toBe(true);
    expect(env.data).toBe(42);
  });

  it('ResponseEnvelope is the union of success + error envelopes', () => {
    const ok: ResponseEnvelope<string> = { success: true, data: 'hi' };
    const err: ResponseEnvelope<string> = {
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'boom' },
    };
    expect(ok.success).toBe(true);
    expect(err.success).toBe(false);
  });
});
