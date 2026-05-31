// /progress/journal client wrappers. Per K-01 + K-02 backend contracts.

import {
  type JournalListResponse,
  type JournalToggleRequest,
  type JournalToggleResponse,
  PROGRESS_PATHS,
} from '@wandolo/shared';
import { authHeaders, jsonHeaders, request, type ApiClientOptions } from './client';

export async function postJournalToggle(
  token: string,
  body: JournalToggleRequest,
  opts: ApiClientOptions = {},
): Promise<JournalToggleResponse> {
  return request<JournalToggleResponse>(
    PROGRESS_PATHS.journal,
    { method: 'POST', headers: jsonHeaders(token), body: JSON.stringify(body) },
    opts,
  );
}

export async function getJournalList(
  token: string,
  query: { page?: number; limit?: number } = {},
  opts: ApiClientOptions = {},
): Promise<JournalListResponse> {
  const usp = new URLSearchParams();
  if (query.page) usp.set('page', String(query.page));
  if (query.limit) usp.set('limit', String(query.limit));
  const qs = usp.toString();
  return request<JournalListResponse>(
    `${PROGRESS_PATHS.journal}${qs ? `?${qs}` : ''}`,
    { method: 'GET', headers: authHeaders(token) },
    opts,
  );
}
