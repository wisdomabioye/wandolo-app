// Topic mastery and the review queue.

import { useQuery } from '@tanstack/react-query';
import { reviewQueue, topicMastery } from '@wandolo/shared';
import { getCatalog } from '../../content/catalog';
import { readProgress } from '../../progress/store';
import { queryKeys } from '../keys';

export function usePractice() {
  return useQuery({
    queryKey: queryKeys.practice.overview(),
    queryFn: () => {
      const catalog = getCatalog();
      const state = readProgress();
      return {
        reviewDue: reviewQueue(catalog, state, new Date()).length,
        topics: topicMastery(catalog, state),
      };
    },
  });
}
