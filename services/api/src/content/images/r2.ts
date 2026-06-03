// E-09 — Cloudflare R2 upload (S3-compatible) via aws4fetch (tiny, edge-grade
// request signer). R2 credentials are author-tool only (this never runs in the
// request-serving path), so aws4fetch is a devDependency.

import { AwsClient } from 'aws4fetch';
import { getEnv } from '../../config/env.js';

/** The wire target: a signed client + the S3 endpoint + bucket. Kept separate
 *  from env so tests (and any S3-compatible server, e.g. MinIO) can target it. */
export interface R2Target {
  client: AwsClient;
  /** S3 endpoint, e.g. https://<account>.r2.cloudflarestorage.com */
  endpoint: string;
  bucket: string;
}

export interface R2Config extends R2Target {
  /** Public base where objects are served, e.g. https://cdn.wandolo.com */
  publicBase: string;
}

/** Build the full R2 config from env, failing loudly if anything's missing. */
export function requireR2(): R2Config {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET, R2_PUBLIC_URL } =
    getEnv();
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET || !R2_PUBLIC_URL) {
    const missing = Object.entries({
      R2_ACCOUNT_ID,
      R2_ACCESS_KEY_ID,
      R2_SECRET_ACCESS_KEY,
      R2_BUCKET,
      R2_PUBLIC_URL,
    })
      .filter(([, v]) => !v)
      .map(([k]) => k);
    throw new Error(`R2 is not configured — set ${missing.join(', ')} in services/api/.env`);
  }
  const client = new AwsClient({
    accessKeyId: R2_ACCESS_KEY_ID,
    secretAccessKey: R2_SECRET_ACCESS_KEY,
    region: 'auto',
    service: 's3',
  });
  return {
    client,
    endpoint: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    bucket: R2_BUCKET,
    publicBase: R2_PUBLIC_URL,
  };
}

/** PUT a single object to the bucket. Re-PUTting an existing key OVERWRITES it
 *  (S3 last-write-wins). Throws on a non-2xx response. */
export async function putObject(
  target: R2Target,
  key: string,
  body: Uint8Array,
  contentType: string,
): Promise<void> {
  const res = await target.client.fetch(`${target.endpoint}/${target.bucket}/${encodeURI(key)}`, {
    method: 'PUT',
    body,
    headers: { 'content-type': contentType },
  });
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`R2 PUT ${key} failed: ${res.status} ${res.statusText} ${detail}`.trim());
  }
}

/** GET a single object's bytes, or null if it doesn't exist (404). Throws on any
 *  other non-2xx. Used by the sync-down tool to restore local staging from R2. */
export async function getObject(target: R2Target, key: string): Promise<Uint8Array | null> {
  const res = await target.client.fetch(`${target.endpoint}/${target.bucket}/${encodeURI(key)}`, {
    method: 'GET',
  });
  if (res.status === 404) return null;
  if (!res.ok) {
    const detail = await res.text().catch(() => '');
    throw new Error(`R2 GET ${key} failed: ${res.status} ${res.statusText} ${detail}`.trim());
  }
  return new Uint8Array(await res.arrayBuffer());
}
