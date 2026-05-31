// /progress client wrappers. Per F-04 + H-00 backend contracts.

import {
  PROGRESS_PATHS,
  type ChallengeResultsResponse,
  type ExploreRequest,
  type ExploreResponse,
} from '@wandolo/shared';
import { authHeaders, jsonHeaders, request, type ApiClientOptions } from './client';

export async function postExplore(
  token: string,
  body: ExploreRequest,
  opts: ApiClientOptions = {},
): Promise<ExploreResponse> {
  return request<ExploreResponse>(
    PROGRESS_PATHS.explore,
    {
      method: 'POST',
      headers: jsonHeaders(token),
      body: JSON.stringify(body),
    },
    opts,
  );
}

/** Recent challenge attempts for the Challenge tab home (H-00). */
export async function getRecentChallengeResults(
  token: string,
  opts: ApiClientOptions = {},
): Promise<ChallengeResultsResponse> {
  return request<ChallengeResultsResponse>(
    PROGRESS_PATHS.challengeResults,
    { method: 'GET', headers: authHeaders(token) },
    opts,
  );
}
