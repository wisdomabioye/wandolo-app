// /achievements client wrapper. Per I-07.

import { ACHIEVEMENTS_PATHS, type AchievementsListResponse } from '@wandolo/shared';
import { authHeaders, request, type ApiClientOptions } from './client';

export async function getAchievements(
  token: string,
  opts: ApiClientOptions = {},
): Promise<AchievementsListResponse> {
  return request<AchievementsListResponse>(
    ACHIEVEMENTS_PATHS.list,
    { method: 'GET', headers: authHeaders(token) },
    opts,
  );
}
