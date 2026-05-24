// Skeleton loader with shimmer effect. Per D-11 spec.
//
// Pattern: a base View at `theme.colors.control.disabledBackground`, with
// a `LinearGradient` overlay that translates left → right on a Reanimated
// loop. Pause/resume by mounting/unmounting (no `playing` prop — when the
// real content arrives, the parent renders something else).
//
// Reusable shape:
//   - `width` / `height` / `borderRadius` — direct numeric props (callers
//     typically know the size of the content they're masking).
//   - Compose multiple <Skeleton /> for complex layouts (e.g., card with
//     image + 2 lines = one big + 2 thin Skeletons).

import { useEffect } from 'react';
import { View, type DimensionValue } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { useUnistyles } from 'react-native-unistyles';

export interface SkeletonProps {
  width: DimensionValue;
  height: DimensionValue;
  borderRadius?: number;
}

const SHIMMER_DURATION_MS = 1400;
/** Width of the moving gradient overlay (relative to parent). */
const SHIMMER_BAR_RATIO = 0.6;

export function Skeleton({ width, height, borderRadius = 6 }: SkeletonProps) {
  const { theme } = useUnistyles();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withRepeat(
      withTiming(1, { duration: SHIMMER_DURATION_MS, easing: Easing.linear }),
      -1, // infinite
      false,
    );
  }, [progress]);

  const overlayStyle = useAnimatedStyle(() => {
    // Translate from -shimmerWidth to 100% so the bar sweeps in and out
    // of the parent's bounds. Reanimated handles % via string interpolation.
    const start = -SHIMMER_BAR_RATIO * 100;
    const end = 100;
    const translatePct = start + (end - start) * progress.value;
    return {
      transform: [{ translateX: `${translatePct}%` }],
    };
  });

  return (
    <View
      style={{
        width,
        height,
        borderRadius,
        overflow: 'hidden',
        backgroundColor: theme.colors.control.disabledBackground,
      }}
      accessibilityLabel="Loading"
      accessibilityRole="progressbar"
    >
      <Animated.View
        style={[
          {
            position: 'absolute',
            top: 0,
            bottom: 0,
            width: `${SHIMMER_BAR_RATIO * 100}%`,
          },
          overlayStyle,
        ]}
      >
        <LinearGradient
          colors={[
            'rgba(255,255,255,0)',
            'rgba(255,255,255,0.18)',
            'rgba(255,255,255,0)',
          ]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 0 }}
          style={{ flex: 1 }}
        />
      </Animated.View>
    </View>
  );
}
