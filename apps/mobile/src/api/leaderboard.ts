// /leaderboard client wrapper. Per J-02.

import {
  LEADERBOARD_PATHS,
  type LeaderboardListQuery,
  type LeaderboardListResponse,
} from '@wandolo/shared';
import { authHeaders, request, type ApiClientOptions } from './client';

export async function getLeaderboard(
  token: string,
  query: Partial<LeaderboardListQuery> = {},
  opts: ApiClientOptions = {},
): Promise<LeaderboardListResponse> {
  const usp = new URLSearchParams();
  if (query.scope) usp.set('scope', query.scope);
  if (query.limit) usp.set('limit', String(query.limit));
  const qs = usp.toString();
  return request<LeaderboardListResponse>(
    `${LEADERBOARD_PATHS.list}${qs ? `?${qs}` : ''}`,
    { method: 'GET', headers: authHeaders(token) },
    opts,
  );
}
