// Placeholder for the R3F globe (lands in G-03). Until then we render a
// stylized circle with a slow rotation, gradient fill, and a few latitude
// arcs to suggest a globe at-a-glance.
//
// Respects `AccessibilityInfo.isReduceMotionEnabled` per D-07 spec.

import { useEffect, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useUnistyles } from 'react-native-unistyles';

export interface GlobeStubProps {
  size?: number;
}

const ROTATION_DURATION_MS = 60_000; // 1 turn per minute — matches design brief §6

export function GlobeStub({ size = 240 }: GlobeStubProps) {
  const { theme } = useUnistyles();
  const c = theme.colors;
  const rotation = useSharedValue(0);
  const [reduceMotion, setReduceMotion] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const sub = AccessibilityInfo.addEventListener(
      'reduceMotionChanged',
      setReduceMotion,
    );
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (reduceMotion) {
      rotation.value = 0;
      return;
    }
    rotation.value = withRepeat(
      withTiming(360, { duration: ROTATION_DURATION_MS, easing: Easing.linear }),
      -1,
      false,
    );
  }, [reduceMotion, rotation]);

  const style = useAnimatedStyle(() => ({
    transform: [{ rotate: `${rotation.value}deg` }],
  }));

  return (
    <View accessibilityRole="image" accessibilityLabel="Globe">
      <Animated.View
        style={[
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            overflow: 'hidden',
            shadowColor: c.brand.primary,
            shadowOffset: { width: 0, height: 10 },
            shadowOpacity: 0.25,
            shadowRadius: 28,
            elevation: 8,
          },
          style,
        ]}
      >
        <LinearGradient
          colors={[c.brand.primary, c.brand.primaryPressed]}
          start={{ x: 0.2, y: 0.1 }}
          end={{ x: 0.9, y: 0.9 }}
          style={{ flex: 1 }}
        />
        {/* Latitude arcs — subtle white overlays. */}
        {[0.25, 0.5, 0.75].map((y) => (
          <View
            key={y}
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: size * y,
              height: 1,
              backgroundColor: 'rgba(255,255,255,0.18)',
            }}
          />
        ))}
      </Animated.View>
    </View>
  );
}
