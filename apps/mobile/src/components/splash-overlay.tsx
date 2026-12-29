// Carries the native splash colour into the app and fades it away, so the
// first screen doesn't snap in.

import { useEffect, useState } from 'react';
import { StyleSheet } from 'react-native';
import Animated, { FadeOut } from 'react-native-reanimated';
import { colors } from '@wandolo/tokens';

const FADE_MS = 350;

export function SplashOverlay() {
  const [visible, setVisible] = useState(true);
  useEffect(() => setVisible(false), []);
  if (!visible) return null;
  return (
    <Animated.View
      exiting={FadeOut.duration(FADE_MS)}
      pointerEvents="none"
      style={[StyleSheet.absoluteFill, styles.splash]}
    />
  );
}

// The native splash is the same in both themes (see app.config.ts).
const styles = StyleSheet.create({
  splash: { backgroundColor: colors.light.brand.primary, zIndex: 1000 },
});
