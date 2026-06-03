import { afterEach, describe, expect, it, vi } from 'vitest';
import { AwsClient } from 'aws4fetch';
import { getObject, putObject, requireR2 } from './r2.js';
import { resetEnvCache } from '../../config/env.js';

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  resetEnvCache();
});

function stubAllR2(): void {
  vi.stubEnv('R2_ACCOUNT_ID', 'acct123');
  vi.stubEnv('R2_ACCESS_KEY_ID', 'akid');
  vi.stubEnv('R2_SECRET_ACCESS_KEY', 'secret');
  vi.stubEnv('R2_BUCKET', 'wandolo-media');
  vi.stubEnv('R2_PUBLIC_URL', 'https://cdn.wandolo.com');
  resetEnvCache();
}

describe('requireR2', () => {
  it('builds the config (endpoint from account id) when all vars are set', () => {
    stubAllR2();
    const cfg = requireR2();
    expect(cfg.bucket).toBe('wandolo-media');
    expect(cfg.endpoint).toBe('https://acct123.r2.cloudflarestorage.com');
    expect(cfg.publicBase).toBe('https://cdn.wandolo.com');
  });

  it('throws and names the missing variable', () => {
    stubAllR2();
    vi.stubEnv('R2_BUCKET', ''); // empty → treated as unset
    resetEnvCache();
    expect(() => requireR2()).toThrow(/R2_BUCKET/);
  });
});

describe('putObject', () => {
  function client(): AwsClient {
    return new AwsClient({ accessKeyId: 'x', secretAccessKey: 'y', region: 'auto', service: 's3' });
  }

  it('PUTs to endpoint/bucket/key with the content type', async () => {
    const c = client();
    const spy = vi.spyOn(c, 'fetch').mockResolvedValue(new Response(null, { status: 200 }));
    await putObject(
      { client: c, endpoint: 'https://e', bucket: 'b' },
      'countries/ng/hero.jpg',
      new Uint8Array([1, 2, 3]),
      'image/jpeg',
    );
    expect(spy).toHaveBeenCalledWith(
      'https://e/b/countries/ng/hero.jpg',
      expect.objectContaining({ method: 'PUT', headers: { 'content-type': 'image/jpeg' } }),
    );
  });

  it('throws on a non-2xx response', async () => {
    const c = client();
    vi.spyOn(c, 'fetch').mockResolvedValue(new Response('denied', { status: 403, statusText: 'Forbidden' }));
    await expect(
      putObject({ client: c, endpoint: 'https://e', bucket: 'b' }, 'k.jpg', new Uint8Array([1]), 'image/jpeg'),
    ).rejects.toThrow(/403/);
  });
});

describe('getObject', () => {
  function client(): AwsClient {
    return new AwsClient({ accessKeyId: 'x', secretAccessKey: 'y', region: 'auto', service: 's3' });
  }

  it('GETs endpoint/bucket/key and returns the bytes', async () => {
    const c = client();
    const spy = vi.spyOn(c, 'fetch').mockResolvedValue(new Response(new Uint8Array([1, 2, 3]), { status: 200 }));
    const body = await getObject({ client: c, endpoint: 'https://e', bucket: 'b' }, 'countries/ng/hero.jpg');
    expect(spy).toHaveBeenCalledWith(
      'https://e/b/countries/ng/hero.jpg',
      expect.objectContaining({ method: 'GET' }),
    );
    expect(body && [...body]).toEqual([1, 2, 3]);
  });

  it('returns null when the object is absent (404)', async () => {
    const c = client();
    vi.spyOn(c, 'fetch').mockResolvedValue(new Response('no such key', { status: 404 }));
    expect(await getObject({ client: c, endpoint: 'https://e', bucket: 'b' }, 'k.jpg')).toBeNull();
  });

  it('throws on any other non-2xx', async () => {
    const c = client();
    vi.spyOn(c, 'fetch').mockResolvedValue(new Response('boom', { status: 500, statusText: 'Server Error' }));
    await expect(
      getObject({ client: c, endpoint: 'https://e', bucket: 'b' }, 'k.jpg'),
    ).rejects.toThrow(/500/);
  });
});
