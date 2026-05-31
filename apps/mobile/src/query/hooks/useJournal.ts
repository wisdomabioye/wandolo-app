// React Query hooks for /progress/journal. Per K-01 + K-02.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type {
  JournalListResponse,
  JournalToggleRequest,
  JournalToggleResponse,
} from '@wandolo/shared';
import { getJournalList, postJournalToggle } from '../../api/journal';
import { readToken } from '../../auth/token';
import { useToastStore } from '../../stores/toast';
import { queryKeys } from '../keys';

export const JOURNAL_LIST_STALE_TIME_MS = 60_000;

export function useJournalList(page = 1, limit = 50, enabled = true) {
  return useQuery<JournalListResponse>({
    queryKey: queryKeys.progress.journalList(page, limit),
    queryFn: async () => {
      const token = await readToken();
      if (!token) throw new Error('Not authenticated');
      return getJournalList(token, { page, limit });
    },
    staleTime: JOURNAL_LIST_STALE_TIME_MS,
    enabled,
  });
}

export function useToggleJournal() {
  const qc = useQueryClient();
  const push = useToastStore((s) => s.push);
  return useMutation<JournalToggleResponse, Error, JournalToggleRequest>({
    mutationFn: async (body) => {
      const token = await readToken();
      if (!token) throw new Error('Not authenticated');
      return postJournalToggle(token, body);
    },
    onSuccess: (data) => {
      // Detail overlay carries savedToJournal/journalNote; stats carries XP.
      void qc.invalidateQueries({ queryKey: queryKeys.countries.detailPrefix() });
      void qc.invalidateQueries({ queryKey: queryKeys.progress.stats() });
      void qc.invalidateQueries({ queryKey: queryKeys.auth.me() });
      void qc.invalidateQueries({ queryKey: queryKeys.progress.journalListPrefix() });

      if (data.xpEarned > 0) {
        push({ message: `+${data.xpEarned} XP — saved to journal`, tone: 'xp' });
      }
      if (data.leveledUp) {
        push({ message: `Level up! You're level ${data.newLevel}`, tone: 'level-up' });
      }
    },
  });
}
