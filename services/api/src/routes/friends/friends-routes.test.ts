// Integration tests for /friends (Phase V social). Gated on DATABASE_URL_TEST.

import type { FastifyInstance } from 'fastify';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { eq } from 'drizzle-orm';
import type { FriendsResponse, SendFriendRequestResponse } from '@wandolo/shared';
import {
  closeTestDb,
  createFriendship,
  createUser,
  db as testDb,
  initTestDb,
  integrationTestsEnabled,
  truncateAll,
} from '../../__tests__/db.js';
import { users } from '../../db/schema/users.js';

const TEST_JWT_SECRET = 'test-jwt-secret-must-be-at-least-32-chars';

let app: FastifyInstance;
let signWandoloToken!: (typeof import('../../auth/wandoloJwt.js'))['signWandoloToken'];

beforeAll(async () => {
  if (!integrationTestsEnabled) return;
  vi.stubEnv('DATABASE_URL', process.env.DATABASE_URL_TEST!);
  vi.stubEnv('REDIS_URL', '');
  vi.stubEnv('JWT_SECRET', TEST_JWT_SECRET);
  vi.resetModules();

  const Fastify = (await import('fastify')).default;
  const { default: errorHandler } = await import('../../plugins/errorHandler.js');
  const { default: authenticatePlugin } = await import('../../plugins/authenticate.js');
  const { default: friendsRoutes } = await import('./index.js');
  ({ signWandoloToken } = await import('../../auth/wandoloJwt.js'));

  app = Fastify();
  await app.register(errorHandler);
  await app.register(authenticatePlugin);
  await app.register(friendsRoutes);
  await app.ready();
  await initTestDb();
});

afterAll(async () => {
  if (!integrationTestsEnabled) return;
  await app?.close();
  await closeTestDb();
  vi.unstubAllEnvs();
});

beforeEach(async () => {
  if (!integrationTestsEnabled) return;
  await truncateAll();
});

function authHeader(userId: string): { authorization: string } {
  return { authorization: `Bearer ${signWandoloToken({ id: userId, email: null, authProvider: 'google' })}` };
}

function sendRequest(from: string, username: string) {
  return app.inject({
    method: 'POST',
    url: '/friends/requests',
    headers: authHeader(from),
    payload: { username },
  });
}

function respond(userId: string, friendshipId: string, action: 'accept' | 'decline') {
  return app.inject({
    method: 'POST',
    url: `/friends/requests/${friendshipId}/respond`,
    headers: authHeader(userId),
    payload: { action },
  });
}

async function friendsOf(userId: string): Promise<FriendsResponse> {
  const res = await app.inject({ method: 'GET', url: '/friends', headers: authHeader(userId) });
  return (res.json() as { data: FriendsResponse }).data;
}

describe.skipIf(!integrationTestsEnabled)('/friends', () => {
  async function trio() {
    const alice = await createUser({ username: 'alice' });
    const bob = await createUser({ username: 'bob' });
    const carol = await createUser({ username: 'carol' });
    return { alice, bob, carol };
  }

  it('requires authentication', async () => {
    const res = await app.inject({ method: 'GET', url: '/friends' });
    expect(res.statusCode).toBe(401);
  });

  it('returns empty lists + own username for a fresh user', async () => {
    const { alice } = await trio();
    const data = await friendsOf(alice.id);
    expect(data).toEqual({ username: 'alice', friends: [], incoming: [], outgoing: [] });
  });

  it('sends a request: outgoing for sender, incoming for recipient', async () => {
    const { alice, bob } = await trio();
    const res = await sendRequest(alice.id, 'bob');
    expect(res.statusCode).toBe(201);
    const sent = (res.json() as { data: SendFriendRequestResponse }).data;
    expect(sent.status).toBe('pending');
    expect(sent.user.username).toBe('bob');

    const aliceView = await friendsOf(alice.id);
    expect(aliceView.outgoing.map((r) => r.user.username)).toEqual(['bob']);
    expect(aliceView.incoming).toEqual([]);

    const bobView = await friendsOf(bob.id);
    expect(bobView.incoming.map((r) => r.user.username)).toEqual(['alice']);
    expect(bobView.outgoing).toEqual([]);
  });

  it('rejects a self-request', async () => {
    const { alice } = await trio();
    expect((await sendRequest(alice.id, 'alice')).statusCode).toBe(400);
  });

  it('404s an unknown username', async () => {
    const { alice } = await trio();
    expect((await sendRequest(alice.id, 'nobody')).statusCode).toBe(404);
  });

  it('rejects a duplicate outgoing request', async () => {
    const { alice } = await trio();
    expect((await sendRequest(alice.id, 'bob')).statusCode).toBe(201);
    expect((await sendRequest(alice.id, 'bob')).statusCode).toBe(400);
  });

  it('auto-accepts a reverse-pending request', async () => {
    const { alice, bob } = await trio();
    await sendRequest(alice.id, 'bob');
    const res = await sendRequest(bob.id, 'alice');
    expect(res.statusCode).toBe(201);
    expect((res.json() as { data: SendFriendRequestResponse }).data.status).toBe('accepted');

    const aliceView = await friendsOf(alice.id);
    expect(aliceView.friends.map((f) => f.user.username)).toEqual(['bob']);
    expect(aliceView.incoming).toEqual([]);
    expect(aliceView.outgoing).toEqual([]);
  });

  it('accept flow makes both parties friends', async () => {
    const { alice, bob } = await trio();
    const sent = (await sendRequest(alice.id, 'bob')).json() as { data: SendFriendRequestResponse };
    expect((await respond(bob.id, sent.data.friendshipId, 'accept')).statusCode).toBe(200);
    expect((await friendsOf(alice.id)).friends.map((f) => f.user.username)).toEqual(['bob']);
    expect((await friendsOf(bob.id)).friends.map((f) => f.user.username)).toEqual(['alice']);
  });

  it('decline deletes the request (recipient can re-request later)', async () => {
    const { alice, bob } = await trio();
    const sent = (await sendRequest(alice.id, 'bob')).json() as { data: SendFriendRequestResponse };
    expect((await respond(bob.id, sent.data.friendshipId, 'decline')).statusCode).toBe(200);
    expect(await friendsOf(alice.id)).toMatchObject({ outgoing: [], friends: [] });
    expect((await friendsOf(bob.id)).incoming).toEqual([]);
    // bob may now send a fresh request
    expect((await sendRequest(bob.id, 'alice')).statusCode).toBe(201);
  });

  it('forbids responding to a request you sent', async () => {
    const { alice } = await trio();
    const sent = (await sendRequest(alice.id, 'bob')).json() as { data: SendFriendRequestResponse };
    expect((await respond(alice.id, sent.data.friendshipId, 'accept')).statusCode).toBe(403);
  });

  it('rejects responding to an already-accepted request', async () => {
    const { alice, bob } = await trio();
    const sent = (await sendRequest(alice.id, 'bob')).json() as { data: SendFriendRequestResponse };
    await respond(bob.id, sent.data.friendshipId, 'accept');
    expect((await respond(bob.id, sent.data.friendshipId, 'accept')).statusCode).toBe(400);
  });

  it('rejects befriending someone you are already friends with', async () => {
    const { alice, bob } = await trio();
    await createFriendship(alice.id, bob.id, { status: 'accepted' });
    expect((await sendRequest(alice.id, 'bob')).statusCode).toBe(400);
  });

  it('removes an accepted friendship (either party)', async () => {
    const { alice, bob } = await trio();
    const f = await createFriendship(alice.id, bob.id, { status: 'accepted' });
    const res = await app.inject({
      method: 'DELETE',
      url: `/friends/${f.id}`,
      headers: authHeader(bob.id),
    });
    expect(res.statusCode).toBe(200);
    expect((await friendsOf(alice.id)).friends).toEqual([]);
  });

  it('404s removing a friendship you are not part of', async () => {
    const { alice, bob, carol } = await trio();
    const f = await createFriendship(alice.id, bob.id, { status: 'accepted' });
    const res = await app.inject({
      method: 'DELETE',
      url: `/friends/${f.id}`,
      headers: authHeader(carol.id),
    });
    expect(res.statusCode).toBe(404);
  });

  it('hides a relationship when the other party is soft-deleted', async () => {
    const { alice, bob } = await trio();
    await createFriendship(alice.id, bob.id, { status: 'accepted' });
    await testDb().update(users).set({ deletedAt: new Date() }).where(eq(users.id, bob.id));
    expect((await friendsOf(alice.id)).friends).toEqual([]);
  });

  it('400s an invalid friendship id param', async () => {
    const { alice } = await trio();
    const res = await app.inject({
      method: 'DELETE',
      url: '/friends/not-a-uuid',
      headers: authHeader(alice.id),
    });
    expect(res.statusCode).toBe(400);
  });
});
