// /progress/stats client wrapper. Per I-05 backend contract.

import { PROGRESS_PATHS, type ProgressStatsResponse } from '@wandolo/shared';
import { authHeaders, request, type ApiClientOptions } from './client';

export async function getProgressStats(
  token: string,
  opts: ApiClientOptions = {},
): Promise<ProgressStatsResponse> {
  return request<ProgressStatsResponse>(
    PROGRESS_PATHS.stats,
    { method: 'GET', headers: authHeaders(token) },
    opts,
  );
}
