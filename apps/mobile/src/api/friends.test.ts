import { describe, expect, it, vi } from 'vitest';
import { getFriends, removeFriend, respondFriendRequest, sendFriendRequest } from './friends';

function jsonOk(data: unknown): Response {
  return new Response(JSON.stringify({ success: true, data }), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

function stubFetch(impl: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>) {
  return vi.fn(impl) as unknown as typeof globalThis.fetch;
}

const BASE = 'http://t';

describe('friends api client', () => {
  it('getFriends GETs /friends with the bearer token', async () => {
    const fetch = stubFetch(async (input, init) => {
      expect(String(input)).toBe(`${BASE}/friends`);
      expect(init?.method).toBe('GET');
      expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer jwt');
      return jsonOk({ username: 'me', friends: [], incoming: [], outgoing: [] });
    });
    const out = await getFriends('jwt', { baseUrl: BASE, fetch });
    expect(out.username).toBe('me');
  });

  it('sendFriendRequest POSTs the username as JSON', async () => {
    const fetch = stubFetch(async (input, init) => {
      expect(String(input)).toBe(`${BASE}/friends/requests`);
      expect(init?.method).toBe('POST');
      expect(JSON.parse(String(init?.body))).toEqual({ username: 'bob' });
      return jsonOk({ friendshipId: 'f1', status: 'pending', user: { id: 'u', username: 'bob', displayName: null, avatarUrl: null, level: 1, xpTotal: 0 } });
    });
    const out = await sendFriendRequest('jwt', 'bob', { baseUrl: BASE, fetch });
    expect(out.status).toBe('pending');
  });

  it('respondFriendRequest substitutes :id and POSTs the action', async () => {
    const fetch = stubFetch(async (input, init) => {
      expect(String(input)).toBe(`${BASE}/friends/requests/f1/respond`);
      expect(JSON.parse(String(init?.body))).toEqual({ action: 'accept' });
      return jsonOk({ ok: true });
    });
    await respondFriendRequest('jwt', 'f1', 'accept', { baseUrl: BASE, fetch });
  });

  it('removeFriend DELETEs /friends/:id', async () => {
    const fetch = stubFetch(async (input, init) => {
      expect(String(input)).toBe(`${BASE}/friends/f1`);
      expect(init?.method).toBe('DELETE');
      return jsonOk({ ok: true });
    });
    await removeFriend('jwt', 'f1', { baseUrl: BASE, fetch });
  });
});
