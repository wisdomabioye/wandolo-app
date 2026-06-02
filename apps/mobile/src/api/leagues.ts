// GET /leagues/me client wrapper. Returns null for anonymous callers (the API
// doesn't place them in a league).

import { LEAGUES_PATHS, type LeagueMeResponse } from '@wandolo/shared';
import { authHeaders, request, type ApiClientOptions } from './client';

export async function getMyLeague(
  token: string,
  opts: ApiClientOptions = {},
): Promise<LeagueMeResponse | null> {
  return request<LeagueMeResponse | null>(
    LEAGUES_PATHS.me,
    { method: 'GET', headers: authHeaders(token) },
    opts,
  );
}
