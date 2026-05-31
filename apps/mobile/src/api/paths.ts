// /paths client wrappers. Per L-01.

import {
  PATHS_PATHS,
  type PathDetailResponse,
  type PathsListResponse,
} from '@wandolo/shared';
import { authHeaders, request, type ApiClientOptions } from './client';

export async function getPathsList(
  token: string,
  opts: ApiClientOptions = {},
): Promise<PathsListResponse> {
  return request<PathsListResponse>(
    PATHS_PATHS.list,
    { method: 'GET', headers: authHeaders(token) },
    opts,
  );
}

export async function getPathDetail(
  token: string,
  idOrSlug: string,
  opts: ApiClientOptions = {},
): Promise<PathDetailResponse> {
  const path = PATHS_PATHS.detail.replace(':id', encodeURIComponent(idOrSlug));
  return request<PathDetailResponse>(
    path,
    { method: 'GET', headers: authHeaders(token) },
    opts,
  );
}
