// Tiny wrappers around `Schema.safeParse(...)` that throw AppError on
// failure, formatting Zod issues for the API envelope. Used by route
// handlers to remove repeated try/catch boilerplate.

import type { ZodTypeAny, z } from 'zod';
import { AppError } from './errorHandler.js';

function parse<S extends ZodTypeAny>(input: unknown, schema: S, where: string): z.infer<S> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) {
    const message = parsed.error.issues
      .map((i) => `${where}.${i.path.join('.')}: ${i.message}`)
      .join('; ');
    throw new AppError('VALIDATION_ERROR', message);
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
