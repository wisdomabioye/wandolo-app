// Tiny wrappers around `Schema.safeParse(...)` that throw AppError on
// failure, formatting Zod issues for the API envelope. Used by route
// handlers to remove repeated try/catch boilerplate.

import type { ZodTypeAny, z } from 'zod';
import { AppError } from './errorHandler.js';

function parse<S extends ZodTypeAny>(input: unknown, schema: S, where: string): z.infer<S> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const { issues } = parsed.error;
    const message = issues
      .map((i) => `${where}.${i.path.join('.')}: ${i.message}`)
      .join('; ');
    // Surface the first failing field path on the envelope (Q-01) so clients
    // can highlight the offending input. Empty for root-level failures
    // (e.g. "expected object, received number").
    const field = issues[0]?.path.join('.') || undefined;
    throw new AppError('VALIDATION_ERROR', message, field);
  }
  return parsed.data;
}

export function validateBody<S extends ZodTypeAny>(body: unknown, schema: S): z.infer<S> {
  return parse(body, schema, 'body');
}

export function validateQuery<S extends ZodTypeAny>(query: unknown, schema: S): z.infer<S> {
  return parse(query, schema, 'query');
}

export function validateParams<S extends ZodTypeAny>(params: unknown, schema: S): z.infer<S> {
  return parse(params, schema, 'params');
}
