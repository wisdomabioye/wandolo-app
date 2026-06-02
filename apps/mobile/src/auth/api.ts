// HTTP wrappers for /auth/* endpoints. Builds on the shared envelope client
// in `api/client.ts` — every endpoint module follows the same shape.

import {
  AUTH_PATHS,
  type AnonymousLoginRequest,
  type AuthSuccessData,
  type MeResponseData,
  type MergeRequest,
  type OAuthLoginRequest,
  type UpgradeRequest,
} from '@wandolo/shared';
import {
  ApiError,
  authHeaders,
  jsonHeaders,
  request,
  type ApiClientOptions,
} from '../api/client';

// Re-export so existing call-sites keep working without churn.
export { ApiError };
export type { ApiClientOptions };

export async function postAnonymous(
  body: AnonymousLoginRequest,
  opts: ApiClientOptions = {},
): Promise<AuthSuccessData> {
  return request<AuthSuccessData>(
    AUTH_PATHS.anonymous,
    { method: 'POST', headers: jsonHeaders(), body: JSON.stringify(body) },
    opts,
  );
}

export async function postLogin(
  body: OAuthLoginRequest,
  opts: ApiClientOptions = {},
): Promise<AuthSuccessData> {
  return request<AuthSuccessData>(
    AUTH_PATHS.login,
    { method: 'POST', headers: jsonHeaders(), body: JSON.stringify(body) },
    opts,
  );
}

export async function patchUpgrade(
  token: string,
  body: UpgradeRequest,
  opts: ApiClientOptions = {},
): Promise<AuthSuccessData> {
  return request<AuthSuccessData>(
    AUTH_PATHS.upgrade,
    { method: 'PATCH', headers: jsonHeaders(token), body: JSON.stringify(body) },
    opts,
  );
}

/** Merge an abandoned anonymous session into the signed-in account. `token`
 *  authenticates the target (real) account; `body.anonymousToken` is the
 *  source. Returns the updated target user (XP/counters recomputed). */
export async function postMerge(
  token: string,
  body: MergeRequest,
  opts: ApiClientOptions = {},
): Promise<MeResponseData> {
  return request<MeResponseData>(
    AUTH_PATHS.merge,
    { method: 'POST', headers: jsonHeaders(token), body: JSON.stringify(body) },
    opts,
  );
}

export async function getMe(
  token: string,
  opts: ApiClientOptions = {},
): Promise<MeResponseData> {
  return request<MeResponseData>(
    AUTH_PATHS.me,
    { method: 'GET', headers: authHeaders(token) },
    opts,
  );
}
