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

/** One push ticket from Expo's `data[]` array (parallel to the messages sent). */
interface ExpoPushTicket {
  status: 'ok' | 'error';
  details?: { error?: string };
}

interface ExpoPushResponseBody {
  data?: ExpoPushTicket[];
}

export interface ExpoPushResult {
  /** Tickets Expo accepted. */
  sent: number;
  /** Tokens Expo rejected as `DeviceNotRegistered` — caller should prune them so
   *  future broadcasts stop re-sending to uninstalled apps. */
  invalidTokens: string[];
}

/** POST the messages to Expo in chunks and inspect the per-ticket receipts.
 *  Best-effort: a failed/unparseable chunk is skipped (never thrown), so one bad
 *  token can't abort a whole broadcast. Tickets line up with the messages sent. */
export async function sendExpoPush(
  messages: readonly ExpoPushMessage[],
  deps: ExpoPushDeps,
): Promise<ExpoPushResult> {
  let sent = 0;
  const invalidTokens: string[] = [];
  for (const chunk of chunkMessages(messages)) {
    try {
      const res = await deps.fetch(EXPO_PUSH_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(chunk),
      });
      if (!res.ok) continue;
      const body = (await res.json()) as ExpoPushResponseBody;
      const tickets = body.data ?? [];
      tickets.forEach((ticket, i) => {
        if (ticket.status === 'ok') {
          sent += 1;
        } else if (ticket.details?.error === 'DeviceNotRegistered' && chunk[i]) {
          invalidTokens.push(chunk[i]!.to);
        }
      });
    } catch {
      // best-effort — skip this chunk
    }
  }
  return { sent, invalidTokens };
}
