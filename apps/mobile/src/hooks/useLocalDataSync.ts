// Keeps screens in step with local data:
//   - any progress change refreshes every query;
//   - content is checked for updates on launch and on return to the app
//     (which also rolls over the daily card and streak);
//   - the streak reminder follows the latest activity.

import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { refreshCatalog } from '../content/catalog';
import { scheduleStreakReminder } from '../progress/reminder';
import { useProgressStore } from '../progress/store';

export function useLocalDataSync(): void {
  const qc = useQueryClient();
  const progress = useProgressStore((s) => s.progress);

  useEffect(() => {
    void qc.invalidateQueries();
    scheduleStreakReminder(progress).catch(() => {});
  }, [qc, progress]);

  useEffect(() => {
    const check = () => {
      void refreshCatalog().then(() => qc.invalidateQueries());
    };
    check();
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => sub.remove();
  }, [qc]);
}
