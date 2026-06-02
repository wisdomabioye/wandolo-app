// `AchievementCriteria` — discriminated union covering all 9 criteria types
// from B.md §B-05. The spec models this as a flat type with optional fields;
// we use a discriminated union for compile-time guarantees:
//   - `continent_complete` MUST carry a `continent`
//   - `custom` MUST carry a `customCheck` and has no threshold
//   - everything else MUST carry a `threshold`
//
// Stored in `achievements.criteria` jsonb. The DB enforces only the
// discriminator value via CHECK (`criteria->>'type' IN (...)`); the rest
// of the shape is enforced by Zod (B-08) at the API boundary.

import type { Continent } from '../enums/continent';

// Each branch is a flat object literal (no intersection-with-interface) so
// the shape matches Zod's `z.discriminatedUnion` output exactly. The drift
// test in services/api/src/__tests__/zod-drift.ts catches divergence.
export type AchievementCriteria =
  | { type: 'countries_explored'; threshold: number }
  | { type: 'challenges_completed'; threshold: number }
  | { type: 'perfect_scores'; threshold: number }
  | { type: 'streak_days'; threshold: number }
  | { type: 'continents_touched'; threshold: number }
  | { type: 'continent_complete'; continent: Continent }
  | { type: 'stars_earned'; threshold: number }
  | { type: 'countries_mastered'; threshold: number }
  | { type: 'custom'; customCheck: string };
