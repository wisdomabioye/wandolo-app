// E-01 (deferred item) — emit a JSON Schema from the Zod authoring contract so
// editors give inline autocomplete + validation on `content/countries/*.yaml`.
// Auto-generated from `CountryContentSchema` so the editor hints can never
// drift from the rules the CLI enforces.

import { zodToJsonSchema } from 'zod-to-json-schema';
import { CountryContentSchema } from '@wandolo/shared';

/** The JSON Schema for a country authoring file (refs inlined for editors). */
export function buildCountryJsonSchema(): Record<string, unknown> {
  return zodToJsonSchema(CountryContentSchema, {
    name: 'CountryContent',
    $refStrategy: 'none',
  }) as Record<string, unknown>;
}

/** Canonical serialized form written to `_schema.json`. */
export function serializeCountryJsonSchema(): string {
  return `${JSON.stringify(buildCountryJsonSchema(), null, 2)}\n`;
}
