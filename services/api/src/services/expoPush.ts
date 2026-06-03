// Expo Push API client (Phase T). Pure message-building + chunking, plus a
// thin injected-fetch sender — so the build/chunk logic is unit-testable and the
// network call is mockable. https://docs.expo.dev/push-notifications/sending-notifications/

export const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
/** Expo accepts at most 100 messages per request. */
export const EXPO_PUSH_CHUNK_SIZE = 100;

export interface PushContent {
  title: string;
  body: string;
  /** Optional deep-link payload delivered to the app (all values stringified). */
  data?: Record<string, string>;
}

export interface ExpoPushMessage extends PushContent {
  to: string;
}

/** One message per token. */
export function buildExpoPushMessages(
  tokens: readonly string[],
  content: PushContent,
): ExpoPushMessage[] {
  return tokens.map((to) => ({
    to,
    title: content.title,
    body: content.body,
    ...(content.data ? { data: content.data } : {}),
  }));
}

/** Split into Expo's max-100 chunks. */
export function chunkMessages(messages: readonly ExpoPushMessage[]): ExpoPushMessage[][] {
  const chunks: ExpoPushMessage[][] = [];
  for (let i = 0; i < messages.length; i += EXPO_PUSH_CHUNK_SIZE) {
    chunks.push(messages.slice(i, i + EXPO_PUSH_CHUNK_SIZE));
  }
  return chunks;
}

export interface ExpoPushDeps {
  fetch: typeof globalThis.fetch;
}

/** POST the messages to Expo in chunks. Returns the count actually sent.
 *  Best-effort: a failed chunk is skipped (logged by the caller), never thrown,
 *  so one bad token can't abort a whole broadcast. */
export async function sendExpoPush(
  messages: readonly ExpoPushMessage[],
  deps: ExpoPushDeps,
): Promise<number> {
  let sent = 0;
  for (const chunk of chunkMessages(messages)) {
    try {
      const res = await deps.fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(chunk),
      });
      if (res.ok) sent += chunk.length;
    } catch {
      // best-effort — skip this chunk
    }
  }
  return sent;
}
