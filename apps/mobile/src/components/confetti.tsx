// Lightweight celebration confetti for the challenge-result screen.
//
// Pure Reanimated — no extra deps. Generates a fixed pool of squares with
// deterministic horizontal positions + randomised colors / rotation; each
// piece animates downward over `DURATION_MS`. The component mounts once,
// runs the burst, then mounts nothing (pointer-events: none so it never
// intercepts taps on the result buttons).

import { useEffect } from 'react';
import { Dimensions, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { useUnistyles } from 'react-native-unistyles';

const DEFAULT_PIECE_COUNT = 24;
const DURATION_MS = 1800;
const PIECE_SIZE = 10;

export interface ConfettiProps {
  count?: number;
}

export function Confetti({ count = DEFAULT_PIECE_COUNT }: ConfettiProps) {
  const { theme } = useUnistyles();
  const { width, height } = Dimensions.get('window');
  const palette = [
    theme.colors.brand.primary,
    theme.colors.feedback.success.base,
    theme.colors.feedback.warning.base,
    theme.colors.feedback.info.base,
  ];

  return (
    <View
      pointerEvents="none"
      style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}
    >
      {Array.from({ length: count }, (_, i) => (
        <ConfettiPiece
          key={i}
          color={palette[i % palette.length]!}
          startX={(width * (i + 0.5)) / count}
          fallTo={height + PIECE_SIZE}
        />
      ))}
    </View>
  );
}

interface ConfettiPieceProps {
  color: string;
  startX: number;
  fallTo: number;
}

function ConfettiPiece({ color, startX, fallTo }: ConfettiPieceProps) {
  const translateY = useSharedValue(-PIECE_SIZE * 2);
  const rotate = useSharedValue(0);

  useEffect(() => {
    translateY.value = withTiming(fallTo, {
      duration: DURATION_MS,
      easing: Easing.in(Easing.quad),
    });
    rotate.value = withTiming(360, { duration: DURATION_MS });
  }, [translateY, rotate, fallTo]);

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateY: translateY.value },
      { rotate: `${rotate.value}deg` },
    ],
  }));

  return (
    <Animated.View
      style={[
        {
          position: 'absolute',
          top: 0,
          left: startX - PIECE_SIZE / 2,
          width: PIECE_SIZE,
          height: PIECE_SIZE,
          backgroundColor: color,
          borderRadius: 2,
        },
        style,
      ]}
    />
  );
}
