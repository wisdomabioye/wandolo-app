// /progress client wrappers. Per F-04 backend contract.

import {
  PROGRESS_PATHS,
  type ExploreRequest,
  type ExploreResponse,
} from '@roamer/shared';
import { jsonHeaders, request, type ApiClientOptions } from './client';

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
