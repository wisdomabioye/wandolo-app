// `pnpm job:purge-deleted` — permanently erase soft-deleted users past the GDPR
// retention window (Q-07). The deploy host runs this on a schedule (daily is
// plenty — the window is 30 days). All testable logic lives in
// `services/userPurge.ts`; this file is only the process-entry shim (mirrors the
// seed CLI; excluded from coverage by the `*.cli.ts` glob).

import { runCli } from '../cli.js';
import {
  ACCOUNT_DELETION_RETENTION_DAYS,
  purgeDeletedUsers,
} from '../services/userPurge.js';

async function main(): Promise<void> {
  const count = await purgeDeletedUsers();
  console.log(
    `[purge-deleted] erased ${count} user(s) soft-deleted > ${ACCOUNT_DELETION_RETENTION_DAYS}d ago`,
  );
  // postgres-js keeps the event loop alive; exit explicitly (matches seed CLI).
  process.exit(0);
}

runCli(import.meta.url, 'purge-deleted', main);
