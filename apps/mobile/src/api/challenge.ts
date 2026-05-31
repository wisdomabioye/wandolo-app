// /countries/:id/challenge client wrappers. Per H-01 + H-02 backend contracts.

import {
  CHALLENGE_PATHS,
  type ChallengeResponse,
  type ChallengeSubmitRequest,
  type ChallengeSubmitResponse,
} from '@wandolo/shared';
import { authHeaders, jsonHeaders, request, type ApiClientOptions } from './client';

function buildPath(template: string, idOrCode: string): string {
  return template.replace(':id', encodeURIComponent(idOrCode));
}

export async function getChallenge(
  token: string,
  idOrCode: string,
  opts: ApiClientOptions = {},
): Promise<ChallengeResponse> {
  return request<ChallengeResponse>(
    buildPath(CHALLENGE_PATHS.get, idOrCode),
    { method: 'GET', headers: authHeaders(token) },
    opts,
  );
}

export async function submitChallenge(
  token: string,
  idOrCode: string,
  body: ChallengeSubmitRequest,
  opts: ApiClientOptions = {},
): Promise<ChallengeSubmitResponse> {
  return request<ChallengeSubmitResponse>(
    buildPath(CHALLENGE_PATHS.submit, idOrCode),
    { method: 'POST', headers: jsonHeaders(token), body: JSON.stringify(body) },
    opts,
  );
}
