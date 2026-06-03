// /weekly-challenge client wrappers (Phase W). Auth required.

import {
  WEEKLY_CHALLENGE_PATHS,
  type WeeklyChallengeResponse,
  type WeeklyChallengeSubmitRequest,
  type WeeklyChallengeSubmitResponse,
} from '@wandolo/shared';
import { authHeaders, jsonHeaders, request, type ApiClientOptions } from './client';

export async function getWeeklyChallenge(
  token: string,
  opts: ApiClientOptions = {},
): Promise<WeeklyChallengeResponse> {
  return request<WeeklyChallengeResponse>(
    WEEKLY_CHALLENGE_PATHS.current,
    { method: 'GET', headers: authHeaders(token) },
    opts,
  );
}

export async function submitWeeklyChallenge(
  token: string,
  body: WeeklyChallengeSubmitRequest,
  opts: ApiClientOptions = {},
): Promise<WeeklyChallengeSubmitResponse> {
  return request<WeeklyChallengeSubmitResponse>(
    WEEKLY_CHALLENGE_PATHS.submit,
    { method: 'POST', headers: jsonHeaders(token), body: JSON.stringify(body) },
    opts,
  );
}
