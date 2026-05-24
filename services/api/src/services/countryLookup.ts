// Build a Drizzle `WHERE` fragment that resolves a country by UUID, ISO
// alpha-2, or ISO alpha-3. Shared by F-03 detail, F-04 explore, and any
// future route that accepts the same `:id` overloading.
//
// Returns `null` when the input doesn't match any known shape — callers
// turn that into a 404.

import { eq, type SQL } from 'drizzle-orm';
import { countries } from '../db/schema/countries.js';

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function buildCountryLookup(id: string): SQL | null {
  if (UUID_RE.test(id)) return eq(countries.id, id);
  if (id.length === 2) return eq(countries.code, id.toUpperCase());
  if (id.length === 3) return eq(countries.code3, id.toUpperCase());
  return null;
}
