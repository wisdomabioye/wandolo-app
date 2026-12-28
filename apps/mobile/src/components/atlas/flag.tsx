// A country's flag: the content's image where there is one, else the emoji.

import { Text, View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { flagEmoji } from '@/atlas/flags';
import { AppImage } from '@/components/app-image';

const ASPECT = 2 / 3;

export function Flag({ code, url, width }: { code: string; url?: string | null; width: number }) {
  const { theme } = useUnistyles();
  const height = width * ASPECT;
  return (
    <View
      accessibilityRole="image"
      accessibilityLabel="Flag"
      style={{ width, height, alignItems: 'center', justifyContent: 'center' }}
    >
      {url ? (
        <AppImage
          source={{ uri: url }}
          style={{ width, height, borderRadius: theme.radius.sm }}
          contentFit="contain"
        />
      ) : (
        <Text style={{ fontSize: height * 0.9, lineHeight: height }}>{flagEmoji(code)}</Text>
      )}
    </View>
  );
}
