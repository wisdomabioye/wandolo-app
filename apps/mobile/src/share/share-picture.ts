// Turns what a view shows into a picture and hands it to the share sheet.

import { makeImageFromView } from '@shopify/react-native-skia';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { RefObject } from 'react';
import type { View } from 'react-native';

export async function sharePicture(view: RefObject<View | null>): Promise<void> {
  const image = await makeImageFromView(view);
  if (!image) throw new Error('The view could not be drawn.');
  const file = new File(Paths.cache, 'wandolo-card.png');
  file.create({ overwrite: true });
  file.write(image.encodeToBytes());
  await Sharing.shareAsync(file.uri, { mimeType: 'image/png', UTI: 'public.png' });
}
