// /countries client wrappers. Per F-02 / F-03 backend contracts.

import {
  COUNTRIES_PATHS,
  type CountriesListQuery,
  type CountriesListResponse,
  type CountryDetailResponse,
} from '@wandolo/shared';
import { authHeaders, request, type ApiClientOptions } from './client';

function buildListQuery(q: Partial<CountriesListQuery>): string {
  const usp = new URLSearchParams();
  // Multi-select: one repeated `continent` key per value (the server accepts
  // single or repeated keys → array).
  for (const c of q.continent ?? []) usp.append('continent', c);
  if (q.search) usp.set('search', q.search);
  if (q.page) usp.set('page', String(q.page));
  if (q.limit) usp.set('limit', String(q.limit));
  const s = usp.toString();
  return s ? `?${s}` : '';
}

export async function getCountriesList(
  query: Partial<CountriesListQuery> = {},
  opts: ApiClientOptions = {},
): Promise<CountriesListResponse> {
  return request<CountriesListResponse>(
    `${COUNTRIES_PATHS.list}${buildListQuery(query)}`,
    { method: 'GET' },
    opts,
  );
}

/**
 * GET /countries/:id. Pass a JWT to receive the `userProgress` overlay; omit
 * for anonymous reads (overlay will be null in that case).
 */
export async function getCountryDetail(
  idOrCode: string,
  token?: string,
  opts: ApiClientOptions = {},
): Promise<CountryDetailResponse> {
  const path = COUNTRIES_PATHS.detail.replace(':id', encodeURIComponent(idOrCode));
  return request<CountryDetailResponse>(
    path,
    { method: 'GET', headers: authHeaders(token) },
    opts,
  );
}
