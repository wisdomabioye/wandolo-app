// Base Card primitive. Pure visual container — radius, padding, shadow.
// Per D-04 spec. Consumed by all specialized cards in `cards/`.
//
// Reusable shape:
//   - `padding` defaults to `theme.spacing.base` (16px); pass `none` to opt out.
//   - `elevation` toggles between flat `surface.card` and `surface.cardElevated`
//     with a subtle shadow.
//   - `onPress` opt-in: when provided, the card becomes a Pressable with
//     `accessibilityRole="button"` and pressed-opacity feedback.
//   - All visual values come from `@wandolo/tokens` — no inline literals.

import { forwardRef } from 'react';
import {
  Pressable,
  View,
  type GestureResponderEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { shadows } from '@wandolo/tokens';

export type CardPadding = 'none' | 'sm' | 'base' | 'lg';
export type CardElevation = 'flat' | 'raised';

export interface CardProps {
  children: React.ReactNode;
  padding?: CardPadding;
  elevation?: CardElevation;
  /** Make the whole card tappable. Adds accessibilityRole="button". */
  onPress?: (e: GestureResponderEvent) => void;
  /** Accessibility label — required when `onPress` is set. */
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export const Card = forwardRef<View, CardProps>(function Card(
  { children, padding = 'base', elevation = 'flat', onPress, accessibilityLabel, style, testID },
  ref,
) {
  const { theme } = useUnistyles();
  const c = theme.colors;

  const baseStyle: ViewStyle = {
    backgroundColor:
      elevation === 'raised' ? c.surface.cardElevated : c.surface.card,
    borderRadius: theme.radius.card,
    padding: paddingToken(theme.spacing, padding),
    ...(elevation === 'raised' ? shadows.md : null),
  };

  if (!onPress) {
    return (
      <View ref={ref} style={[baseStyle, style]} testID={testID}>
        {children}
      </View>
    );
  }

  return (
    <Pressable
      ref={ref}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      testID={testID}
      style={({ pressed }) => [baseStyle, pressed ? { opacity: 0.92 } : null, style]}
    >
      {children}
    </Pressable>
  );
});

function paddingToken(
  spacing: ReturnType<typeof useUnistyles>['theme']['spacing'],
  p: CardPadding,
): number {
  switch (p) {
    case 'none':
      return 0;
    case 'sm':
      return spacing.sm;
    case 'lg':
      return spacing.lg;
    case 'base':
    default:
      return spacing.base;
  }
}
