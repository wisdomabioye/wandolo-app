// Generic envelope-aware fetch client. Shared by every API call from the
// mobile app — auth, countries, daily, progress, etc.
//
// Reads `EXPO_PUBLIC_API_URL` at module load (Metro inlines into the bundle).
// Tests inject `baseUrl` / `fetch` via `ApiClientOptions`.

import type { ErrorCode } from '@roamer/shared';

const DEFAULT_BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? '';

export interface ApiClientOptions {
  baseUrl?: string;
  fetch?: typeof globalThis.fetch;
}

export class ApiError extends Error {
  readonly code: ErrorCode | 'NETWORK_ERROR';
  readonly status: number;
  constructor(code: ErrorCode | 'NETWORK_ERROR', message: string, status = 0) {
    super(message);
    this.code = code;
    this.status = status;
  }
}

interface SuccessEnvelope<T> {
  success: true;
  data: T;
}
interface ErrorEnvelope {
  success: false;
  error: { code: ErrorCode; message: string; field?: string };
}

function isEnvelope<T>(v: unknown): v is SuccessEnvelope<T> | ErrorEnvelope {
  // Strict boolean check: a proxy / misconfigured server returning
  // `{ success: 'true' }` (string) or `{ success: 1 }` (number) would
  // otherwise slip past `body.success === false` and hand the caller
  // `undefined` typed as T.
  return (
    typeof v === 'object' &&
    v !== null &&
    typeof (v as { success?: unknown }).success === 'boolean'
  );
}

export async function request<T>(
  path: string,
  init: RequestInit,
  opts: ApiClientOptions = {},
): Promise<T> {
  const baseUrl = opts.baseUrl ?? DEFAULT_BASE_URL;
  const doFetch = opts.fetch ?? globalThis.fetch;
  let res: Response;
  try {
    res = await doFetch(`${baseUrl}${path}`, init);
  } catch (err) {
    throw new ApiError(
      'NETWORK_ERROR',
      err instanceof Error ? err.message : 'Network request failed',
    );
  }
  let body: unknown;
  try {
    body = await res.json();
  } catch {
    throw new ApiError('INTERNAL_ERROR', `Non-JSON response (status ${res.status})`, res.status);
  }
  if (!isEnvelope<T>(body)) {
    throw new ApiError('INTERNAL_ERROR', `Malformed envelope (status ${res.status})`, res.status);
  }
  if (body.success === false) {
    throw new ApiError(body.error.code, body.error.message, res.status);
  }
  return body.data;
}

/** Build standard JSON headers, optionally with bearer token. */
export function jsonHeaders(token?: string): Record<string, string> {
  const h: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) h.Authorization = `Bearer ${token}`;
  return h;
}

/** Build auth-only headers (GET/DELETE/etc). */
export function authHeaders(token?: string): Record<string, string> {
  return token ? { Authorization: `Bearer ${token}` } : {};
}
