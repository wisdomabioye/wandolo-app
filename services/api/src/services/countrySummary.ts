// Maps a country row (or any join that carries the same columns) to the
// shared `CountrySummary` embed shape. One mapper so every list endpoint that
// embeds a country emits an identical, schema-validated shape.

import type { Continent, CountrySummary } from '@wandolo/shared';

/** Minimal column set every caller already has on its joined country row. */
export interface CountrySummarySource {
  id: string;
  code: string;
  name: string;
  continent: Continent;
  flagUrl: string | null;
  heroImageUrl: string | null;
}

export function toCountrySummary(c: CountrySummarySource): CountrySummary {
  return {
    id: c.id,
    code: c.code,
    name: c.name,
    continent: c.continent,
    flagUrl: c.flagUrl,
    heroImageUrl: c.heroImageUrl,
  };
}
