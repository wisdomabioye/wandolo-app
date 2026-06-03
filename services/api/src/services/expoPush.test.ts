import { describe, expect, it, vi } from 'vitest';
import {
  EXPO_PUSH_URL,
  buildExpoPushMessages,
  chunkMessages,
  sendExpoPush,
} from './expoPush.js';

const content = { title: 'Hi', body: 'There', data: { route: '/weekly-challenge' } };

describe('buildExpoPushMessages', () => {
  it('builds one message per token, carrying title/body/data', () => {
    const msgs = buildExpoPushMessages(['t1', 't2'], content);
    expect(msgs).toEqual([
      { to: 't1', title: 'Hi', body: 'There', data: { route: '/weekly-challenge' } },
      { to: 't2', title: 'Hi', body: 'There', data: { route: '/weekly-challenge' } },
    ]);
  });
  it('omits data when not provided', () => {
    expect(buildExpoPushMessages(['t1'], { title: 'a', body: 'b' })[0]).toEqual({
      to: 't1',
      title: 'a',
      body: 'b',
    });
  });
});

describe('chunkMessages', () => {
  it('splits into max-100 chunks', () => {
    const msgs = buildExpoPushMessages(
      Array.from({ length: 250 }, (_, i) => `t${i}`),
      { title: 'a', body: 'b' },
    );
    const chunks = chunkMessages(msgs);
    expect(chunks.map((c) => c.length)).toEqual([100, 100, 50]);
  });
});

describe('sendExpoPush', () => {
  /** A fetch stub that returns one ticket per message in the POSTed chunk; tokens
   *  in `invalid` come back as DeviceNotRegistered, the rest as ok. */
  function ticketingFetch(invalid: Set<string> = new Set<string>()) {
    return vi.fn(async (_url: string, init: { body: string }) => {
      const chunk = JSON.parse(init.body) as { to: string }[];
      const data = chunk.map((m) =>
        invalid.has(m.to)
          ? { status: 'error', details: { error: 'DeviceNotRegistered' } }
          : { status: 'ok', id: 'x' },
      );
      return new Response(JSON.stringify({ data }), { status: 200 });
    }) as unknown as typeof globalThis.fetch;
  }

  it('POSTs each chunk to the Expo endpoint and counts the accepted tickets', async () => {
    const fetch = ticketingFetch();
    const msgs = buildExpoPushMessages(
      Array.from({ length: 150 }, (_, i) => `t${i}`),
      { title: 'a', body: 'b' },
    );
    const res = await sendExpoPush(msgs, { fetch });
    expect(res).toEqual({ sent: 150, invalidTokens: [] });
    expect(fetch).toHaveBeenCalledTimes(2);
    expect((fetch as unknown as { mock: { calls: unknown[][] } }).mock.calls[0]![0]).toBe(EXPO_PUSH_URL);
  });

  it('skips a failed chunk without throwing (one bad batch ≠ aborted broadcast)', async () => {
    let call = 0;
    const fetch = vi.fn(async (_url: string, init: { body: string }) => {
      call += 1;
      if (call === 1) return new Response('err', { status: 500 });
      const chunk = JSON.parse(init.body) as { to: string }[];
      return new Response(JSON.stringify({ data: chunk.map(() => ({ status: 'ok' })) }), {
        status: 200,
      });
    }) as unknown as typeof globalThis.fetch;
    const msgs = buildExpoPushMessages(
      Array.from({ length: 150 }, (_, i) => `t${i}`),
      { title: 'a', body: 'b' },
    );
    expect(await sendExpoPush(msgs, { fetch })).toEqual({ sent: 50, invalidTokens: [] });
  });

  it('flags only DeviceNotRegistered tokens; counts ok; ignores other errors', async () => {
    const fetch = vi.fn(async (_url: string, init: { body: string }) => {
      const chunk = JSON.parse(init.body) as { to: string }[];
      const data = chunk.map((m) => {
        if (m.to === 'gone') return { status: 'error', details: { error: 'DeviceNotRegistered' } };
        if (m.to === 'big') return { status: 'error', details: { error: 'MessageTooBig' } };
        return { status: 'ok' };
      });
      return new Response(JSON.stringify({ data }), { status: 200 });
    }) as unknown as typeof globalThis.fetch;
    const msgs = buildExpoPushMessages(['ok1', 'gone', 'big'], { title: 'a', body: 'b' });
    // ok1 → sent; gone → pruned; big (other error) → neither.
    expect(await sendExpoPush(msgs, { fetch })).toEqual({ sent: 1, invalidTokens: ['gone'] });
  });

  it('returns empty with no messages (no fetch)', async () => {
    const fetch = vi.fn() as unknown as typeof globalThis.fetch;
    expect(await sendExpoPush([], { fetch })).toEqual({ sent: 0, invalidTokens: [] });
    expect(fetch).not.toHaveBeenCalled();
  });
});
