// LearningPath Zod schemas — mirrors
// services/api/src/db/schema/learningPaths.ts.

import { z } from 'zod';
import { LEARNING_PATH_DIFFICULTIES } from '../../enums/learning-path-difficulty';

export const LearningPathSchema = z.object({
  id: z.string().uuid(),
  slug: z.string().regex(/^[a-z0-9_-]+$/),
  title: z.string(),
  description: z.string(),
  coverImageUrl: z.string().nullable(),
  countryIds: z.array(z.string().uuid()).min(1),
  estimatedMinutes: z.number().int().min(0).nullable(),
  difficulty: z.enum(LEARNING_PATH_DIFFICULTIES),
  isPremium: z.boolean(),
  isActive: z.boolean(),
  sortOrder: z.number().int(),
  createdAt: z.date(),
});

export type LearningPath = z.infer<typeof LearningPathSchema>;

export const NewLearningPathSchema = z.object({
  id: z.string().uuid().optional(),
  slug: z.string().regex(/^[a-z0-9_-]+$/),
  title: z.string(),
  description: z.string(),
  coverImageUrl: z.string().nullish(),
  countryIds: z.array(z.string().uuid()).min(1),
  estimatedMinutes: z.number().int().min(0).nullish(),
  difficulty: z.enum(LEARNING_PATH_DIFFICULTIES).optional(),
  isPremium: z.boolean().optional(),
  isActive: z.boolean().optional(),
  sortOrder: z.number().int().optional(),
  createdAt: z.date().optional(),
});

export type NewLearningPath = z.infer<typeof NewLearningPathSchema>;
