// Export progress to a file the player can keep, and read one back.

import { exportProgress, parseBackup, type ProgressState } from '@wandolo/shared';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { readProgress } from './store';

export async function shareBackup(now = new Date()): Promise<void> {
  const file = new File(Paths.cache, `wandolo-progress-${now.toISOString().slice(0, 10)}.json`);
  if (file.exists) file.delete();
  file.create();
  file.write(exportProgress(readProgress(), now));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', UTI: 'public.json' });
}

export type PickedBackup =
  | { status: 'cancelled' }
  | { status: 'invalid' }
  | { status: 'ok'; progress: ProgressState };

export async function pickBackup(): Promise<PickedBackup> {
  // Any type: some file providers don't label `.json` as application/json.
  const picked = await DocumentPicker.getDocumentAsync({ type: '*/*', copyToCacheDirectory: true });
  if (picked.canceled || !picked.assets[0]) return { status: 'cancelled' };
  const progress = parseBackup(await new File(picked.assets[0].uri).text());
  return progress ? { status: 'ok', progress } : { status: 'invalid' };
}
