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
  it('POSTs each chunk to the Expo endpoint and counts the sent', async () => {
    const fetch = vi.fn(async () => new Response('{}', { status: 200 })) as unknown as typeof globalThis.fetch;
    const msgs = buildExpoPushMessages(
      Array.from({ length: 150 }, (_, i) => `t${i}`),
      { title: 'a', body: 'b' },
    );
    const sent = await sendExpoPush(msgs, { fetch });
    expect(sent).toBe(150);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect((fetch as unknown as { mock: { calls: unknown[][] } }).mock.calls[0]![0]).toBe(EXPO_PUSH_URL);
  });

  it('skips a failed chunk without throwing (one bad batch ≠ aborted broadcast)', async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response('err', { status: 500 }))
      .mockResolvedValueOnce(new Response('{}', { status: 200 })) as unknown as typeof globalThis.fetch;
    const msgs = buildExpoPushMessages(
      Array.from({ length: 150 }, (_, i) => `t${i}`),
      { title: 'a', body: 'b' },
    );
    expect(await sendExpoPush(msgs, { fetch })).toBe(50); // only the 2nd (50-msg) chunk
  });

  it('returns 0 with no messages (no fetch)', async () => {
    const fetch = vi.fn() as unknown as typeof globalThis.fetch;
    expect(await sendExpoPush([], { fetch })).toBe(0);
    expect(fetch).not.toHaveBeenCalled();
  });
});
