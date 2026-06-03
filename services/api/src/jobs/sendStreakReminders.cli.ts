// `pnpm job:streak-reminders` — push a streak nudge to at-risk users. Run on a
// schedule late in the UTC day. Process shim; logic lives in streakReminders.ts.

import { runCli } from '../cli.js';
import { db } from '../db/client.js';
import { runStreakReminders } from './streakReminders.js';

async function main(): Promise<void> {
  const result = await runStreakReminders({ database: db(), fetch: globalThis.fetch, now: new Date() });
  console.log(`[streak-reminders] at-risk users=${result.users} notifications sent=${result.sent}`);
  process.exit(0);
}

runCli(import.meta.url, 'streak-reminders', main);
