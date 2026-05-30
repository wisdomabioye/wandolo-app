// Q-01 — the validate* helpers must surface the failing field path on the
// VALIDATION_ERROR envelope (via AppError.field), not just inside the message.

import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { AppError } from './errorHandler.js';
import { validateBody, validateParams, validateQuery } from './validateBody.js';

const Body = z.object({ name: z.string() });

describe('validateBody', () => {
  it('returns parsed data on success', () => {
    expect(validateBody({ name: 'Ada' }, Body)).toEqual({ name: 'Ada' });
  });

  it('throws VALIDATION_ERROR with the field path for a wrong type', () => {
    try {
      validateBody({ name: 123 }, Body);
      expect.unreachable('should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(AppError);
      const e = err as AppError;
      expect(e.code).toBe('VALIDATION_ERROR');
      expect(e.field).toBe('name');
      expect(e.message).toContain('body.name');
    }
  });

  it('reports a nested field path with dotted + indexed segments', () => {
    const schema = z.object({
      answers: z.array(z.object({ questionId: z.string() })),
    });
    try {
      validateBody({ answers: [{ questionId: 7 }] }, schema);
      expect.unreachable('should have thrown');
    } catch (err) {
      expect((err as AppError).field).toBe('answers.0.questionId');
    }
  });

  it('leaves field undefined for a root-level type failure', () => {
    try {
      validateBody(42, Body);
      expect.unreachable('should have thrown');
    } catch (err) {
      expect((err as AppError).field).toBeUndefined();
    }
  });
});

describe('validateQuery / validateParams', () => {
  it('prefixes the message with the input location but keeps field unprefixed', () => {
    try {
      validateQuery({ name: 1 }, Body);
      expect.unreachable('should have thrown');
    } catch (err) {
      const e = err as AppError;
      expect(e.message).toContain('query.name');
      expect(e.field).toBe('name');
    }
  });

  it('validateParams returns parsed data on success', () => {
    const Params = z.object({ id: z.string().min(2) });
    expect(validateParams({ id: 'BR' }, Params)).toEqual({ id: 'BR' });
  });
});
