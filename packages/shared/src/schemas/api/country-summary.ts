// CountrySummary — the minimal country shape that list endpoints embed
// alongside a row (journal entries, challenge results, …). Extracted so the
// embed shape lives in exactly one place instead of being re-declared per
// response schema.

import { z } from 'zod';
import { CONTINENTS } from '../../enums/continent';

export const CountrySummarySchema = z.object({
  id: z.string().uuid(),
  code: z.string(),
  name: z.string(),
  continent: z.enum(CONTINENTS),
  flagUrl: z.string().nullable(),
  heroImageUrl: z.string().nullable(),
});
export type CountrySummary = z.infer<typeof CountrySummarySchema>;
