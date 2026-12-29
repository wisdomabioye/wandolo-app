// What the atlas screens need from the content and the player's progress.

import { useMemo } from 'react';
import { placeOf } from '@/atlas/places';
import { countryStates } from '@/atlas/progress';
import type { AtlasCountry } from '@/atlas/types';
import { getCatalog } from '@/content/catalog';
import { useProgressStore } from '@/progress/store';
import { useAllCountries } from './useCountriesList';

export function useAtlas() {
  // Refetched when new content arrives. Everything here follows the time of
  // that fetch, as the catalog can change while this list stays the same.
  const { data, dataUpdatedAt, isError, refetch } = useAllCountries();
  const progress = useProgressStore((s) => s.progress);

  /** The countries that have a story, by code. */
  const stories = useMemo(() => new Map((data?.items ?? []).map((c) => [c.code, c])), [data]);
  /** Every country, by code. */
  const entries = useMemo(
    () => new Map(dataUpdatedAt ? getCatalog().atlas.map((a) => [a.code, a]) : []),
    [dataUpdatedAt],
  );
  const states = useMemo(
    () => (dataUpdatedAt ? countryStates(getCatalog(), progress) : {}),
    [dataUpdatedAt, progress],
  );
  const collections = useMemo(
    () =>
      dataUpdatedAt ? [...getCatalog().collections].sort((a, b) => a.sortOrder - b.sortOrder) : [],
    [dataUpdatedAt],
  );
  const describe = useMemo(
    () => (country: AtlasCountry) => placeOf(country, entries),
    [entries],
  );
  return { stories, entries, states, collections, describe, isError, refetch };
}
