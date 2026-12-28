// What the atlas screens need from the content and the player's progress.

import { useMemo } from 'react';
import { countryStates } from '@/atlas/progress';
import { getCatalog } from '@/content/catalog';
import { useProgressStore } from '@/progress/store';
import { useCountriesList } from './useCountriesList';

export function useAtlas() {
  // Refetched when new content arrives.
  const { data, dataUpdatedAt } = useCountriesList({ limit: 100 });
  const progress = useProgressStore((s) => s.progress);
  const content = useMemo(
    () => new Map((data?.items ?? []).map((c) => [c.code, c])),
    [data],
  );
  // The catalog's questions can change while the country list stays the same,
  // so this follows the time of the fetch rather than the list.
  const states = useMemo(
    () => (dataUpdatedAt ? countryStates(getCatalog(), progress) : {}),
    [dataUpdatedAt, progress],
  );
  return { content, states };
}
