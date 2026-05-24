// Shared pagination request/response shapes. Per `03-ARCHITECTURE.md §4`
// — all list endpoints use this same pair so client + server agree.

import { z } from 'zod';

export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 50;
export const MAX_LIMIT = 100;

/** Pulled from `?page=&limit=` query string — all string-typed at the wire. */
export const PaginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(DEFAULT_PAGE),
  limit: z.coerce.number().int().min(1).max(MAX_LIMIT).default(DEFAULT_LIMIT),
});
export type PaginationQuery = z.infer<typeof PaginationQuerySchema>;

/** Composable response envelope for any list endpoint. */
export function PaginatedListSchema<T extends z.ZodTypeAny>(item: T) {
  return z.object({
    items: z.array(item),
    total: z.number().int().min(0),
    page: z.number().int().min(1),
    limit: z.number().int().min(1),
    hasMore: z.boolean(),
  });
}

export interface PaginatedList<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
}
