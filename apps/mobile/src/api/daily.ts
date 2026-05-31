// /daily client wrapper. Per F-05 backend contract.

import { DAILY_PATHS, type DailyResponse } from '@wandolo/shared';
import { authHeaders, request, type ApiClientOptions } from './client';

/**
 * GET /daily. Token-optional — without it, `userExplored` is always false.
 */
export async function getDailyDiscovery(
  token?: string,
  opts: ApiClientOptions = {},
): Promise<DailyResponse> {
  return request<DailyResponse>(
    DAILY_PATHS.today,
    { method: 'GET', headers: authHeaders(token) },
    opts,
  );
}
