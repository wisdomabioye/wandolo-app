// Export / import of progress as a JSON document the player can keep.

import { z } from 'zod';
import { ProgressStateSchema, type ProgressState } from './state';

const BACKUP_APP_ID = 'wandolo';

const BackupSchema = z.object({
  app: z.literal(BACKUP_APP_ID),
  exportedAt: z.string().datetime(),
  progress: ProgressStateSchema,
});

export function exportProgress(progress: ProgressState, now: Date): string {
  return JSON.stringify({ app: BACKUP_APP_ID, exportedAt: now.toISOString(), progress });
}

/** `null` when the text isn't a Wandolo backup this version can read. */
export function parseBackup(text: string): ProgressState | null {
  try {
    const parsed = BackupSchema.safeParse(JSON.parse(text.trim()));
    return parsed.success ? parsed.data.progress : null;
  } catch {
    return null;
  }
}
