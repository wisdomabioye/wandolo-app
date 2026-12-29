// What a trainer round draws from: one continent, or everywhere.

import { TOUCHABLE_CONTINENTS, type AtlasEntry, type TouchableContinent } from '@wandolo/shared';

export type TrainerScope = TouchableContinent | 'world';

export const scopeOf = (param: string | undefined): TrainerScope =>
  TOUCHABLE_CONTINENTS.find((c) => c === param) ?? 'world';

export const scopeTitle = (scope: TrainerScope): string =>
  scope === 'world' ? 'Whole world' : scope;

/** The listed countries of a scope. Content can change without an app release,
 *  so only those the bundled map has are asked. */
export function poolOf(
  entries: ReadonlyMap<string, AtlasEntry>,
  scope: TrainerScope,
  onMap: ReadonlyMap<string, unknown>,
): AtlasEntry[] {
  return [...entries.values()].filter(
    (e) => onMap.has(e.code) && (scope === 'world' || e.continent === scope),
  );
}
