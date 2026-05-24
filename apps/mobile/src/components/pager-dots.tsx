// PagerDots — small N-dot indicator used by onboarding (D-07/08/09) and
// any future swipe pager. Active dot is wider + brand-colored.

import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';

export interface PagerDotsProps {
  count: number;
  activeIndex: number;
}

const DOT_SIZE = 6;
const ACTIVE_DOT_WIDTH = 18;

export function PagerDots({ count, activeIndex }: PagerDotsProps) {
  const { theme } = useUnistyles();
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ now: activeIndex + 1, min: 1, max: count }}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: theme.spacing.xs,
      }}
    >
      {Array.from({ length: count }, (_, i) => {
        const active = i === activeIndex;
        return (
          <View
            key={i}
            style={{
              width: active ? ACTIVE_DOT_WIDTH : DOT_SIZE,
              height: DOT_SIZE,
              borderRadius: DOT_SIZE / 2,
              backgroundColor: active
                ? theme.colors.brand.primary
                : theme.colors.border.strong,
            }}
          />
        );
      })}
    </View>
  );
}
