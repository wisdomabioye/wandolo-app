// /users/me client wrappers. Per F-13 backend contract.

import {
  type DeleteUserMeResponse,
  type UpdateUserMeRequest,
  USERS_PATHS,
  type UserResponse,
} from '@wandolo/shared';
import { jsonHeaders, request, type ApiClientOptions } from './client';

export async function patchUserMe(
  token: string,
  body: UpdateUserMeRequest,
  opts: ApiClientOptions = {},
): Promise<UserResponse> {
  return request<UserResponse>(
    USERS_PATHS.me,
    { method: 'PATCH', headers: jsonHeaders(token), body: JSON.stringify(body) },
    opts,
  );
}

export async function deleteUserMe(
  token: string,
  opts: ApiClientOptions = {},
): Promise<DeleteUserMeResponse> {
  return request<DeleteUserMeResponse>(
    USERS_PATHS.me,
    { method: 'DELETE', headers: jsonHeaders(token) },
    opts,
  );
}
