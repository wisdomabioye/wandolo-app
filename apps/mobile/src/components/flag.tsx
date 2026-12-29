// A country's flag: the content's image where it can be had, else the emoji.

import { useState } from 'react';
import { Text, View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { flagEmoji } from '@/atlas/flags';
import { AppImage } from '@/components/app-image';

const ASPECT = 2 / 3;

export function Flag({ code, url, width }: { code: string; url?: string | null; width: number }) {
  const { theme } = useUnistyles();
  const height = width * ASPECT;
  const [failed, setFailed] = useState<string | null>(null);
  return (
    <View
      // One element to a screen reader: the emoji's own name would give it away.
      accessible
      accessibilityRole="image"
      accessibilityLabel="Flag"
      style={{ width, height, alignItems: 'center', justifyContent: 'center' }}
    >
      {url && url !== failed ? (
        <AppImage
          source={{ uri: url }}
          style={{ width, height, borderRadius: theme.radius.sm }}
          contentFit="contain"
          onError={() => setFailed(url)}
        />
      ) : (
        <Text style={{ fontSize: height * 0.9, lineHeight: height }}>{flagEmoji(code)}</Text>
      )}
    </View>
  );
}
