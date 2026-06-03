import { describe, expect, it, vi } from 'vitest';
import { registerPushToken, removePushToken } from './push';

function jsonOk(): Response {
  return new Response(JSON.stringify({ success: true, data: { ok: true } }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}
function stubFetch(impl: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>) {
  return vi.fn(impl) as unknown as typeof globalThis.fetch;
}
const BASE = 'http://t';

describe('push api client', () => {
  it('registers the expo token + platform with the auth bearer', async () => {
    const fetch = stubFetch(async (input, init) => {
      expect(String(input)).toBe(`${BASE}/push/tokens`);
      expect(init?.method).toBe('POST');
      expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer jwt');
      expect(JSON.parse(String(init?.body))).toEqual({ token: 'ExpoTok[1]', platform: 'android' });
      return jsonOk();
    });
    await registerPushToken('jwt', 'ExpoTok[1]', 'android', { baseUrl: BASE, fetch });
  });

  it('removes a token via DELETE', async () => {
    const fetch = stubFetch(async (input, init) => {
      expect(String(input)).toBe(`${BASE}/push/tokens`);
      expect(init?.method).toBe('DELETE');
      expect(JSON.parse(String(init?.body))).toEqual({ token: 'ExpoTok[1]' });
      return jsonOk();
    });
    await removePushToken('jwt', 'ExpoTok[1]', { baseUrl: BASE, fetch });
  });
});
