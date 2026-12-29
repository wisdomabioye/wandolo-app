// The countries of a collection, as the app can show them.

import type { AtlasEntry, Collection } from '@wandolo/shared';

/** A collection's listed countries that are on the map, by name. */
export function membersOf(
  collection: Collection,
  entries: ReadonlyMap<string, AtlasEntry>,
  onMap: ReadonlyMap<string, unknown>,
): AtlasEntry[] {
  return collection.countryCodes
    .flatMap((code) => (onMap.has(code) ? (entries.get(code) ?? []) : []))
    .sort((a, b) => a.name.localeCompare(b.name));
}
