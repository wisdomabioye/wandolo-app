// Saved countries. Writes go through the progress store, which refreshes
// every query (see `useLocalDataSync`).

import { useMutation, useQuery } from '@tanstack/react-query';
import {
  listJournal,
  toggleJournal,
  type JournalListResponse,
  type JournalToggleRequest,
  type JournalToggleResponse,
} from '@wandolo/shared';
import { getCatalog } from '../../content/catalog';
import { readProgress, useProgressStore } from '../../progress/store';
import { useToastStore } from '../../stores/toast';
import { queryKeys } from '../keys';

export function useJournalList(page = 1, limit = 50) {
  return useQuery<JournalListResponse>({
    queryKey: queryKeys.progress.journalList(page, limit),
    queryFn: () => listJournal(getCatalog(), readProgress(), { page, limit }),
  });
}

/** Every visited country's ISO code — for the journal map. */
export function useVisitedCountryCodes() {
  return useQuery<string[]>({
    queryKey: queryKeys.progress.visitedCodes(),
    queryFn: () =>
      listJournal(getCatalog(), readProgress(), { limit: Number.MAX_SAFE_INTEGER }).items.map(
        (entry) => entry.country.code,
      ),
  });
}

export function useToggleJournal() {
  const push = useToastStore((s) => s.push);
  return useMutation<JournalToggleResponse, Error, JournalToggleRequest>({
    mutationFn: async (body) =>
      useProgressStore
        .getState()
        .commit(toggleJournal(getCatalog(), readProgress(), body, new Date())),
    onSuccess: (data) => {
      if (data.xpEarned > 0) {
        push({ message: `+${data.xpEarned} XP — saved to journal`, tone: 'xp' });
      }
      if (data.leveledUp) {
        push({ message: `Level up! You're level ${data.newLevel}`, tone: 'level-up' });
      }
    },
  });
}
