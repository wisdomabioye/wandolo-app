// UserProgressVisit Zod schemas — mirrors
// services/api/src/db/schema/userProgressVisits.ts. Append-only visit log.

import { z } from 'zod';

export const UserProgressVisitSchema = z.object({
  id: z.string().uuid(),
  userProgressId: z.string().uuid(),
  visitedAt: z.date(),
});

export type UserProgressVisit = z.infer<typeof UserProgressVisitSchema>;

export const NewUserProgressVisitSchema = z.object({
  id: z.string().uuid().optional(),
  userProgressId: z.string().uuid(),
  visitedAt: z.date().optional(),
});

export type NewUserProgressVisit = z.infer<typeof NewUserProgressVisitSchema>;
