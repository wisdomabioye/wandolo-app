// IconButton primitive. Per D-03 spec. Square, single icon, no label.
// Variants match Button (primary, secondary, ghost, destructive).
// Sizes: sm (32x32), md (40x40), lg (48x48).

import { forwardRef } from 'react';
import {
  Pressable,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import type { ButtonVariant } from './button';

export type IconButtonSize = 'sm' | 'md' | 'lg';

export interface IconButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  /** Render-prop receives the resolved foreground color so callers don't
   *  need to pass it explicitly to their icon component. */
  icon: (props: { color: string; size: number }) => React.ReactNode;
  /** Accessibility label — required for screen readers since there's no text. */
  accessibilityLabel: string;
  variant?: ButtonVariant;
  size?: IconButtonSize;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

const SIZE_PX: Record<IconButtonSize, number> = { sm: 32, md: 40, lg: 48 };
const ICON_PX: Record<IconButtonSize, number> = { sm: 16, md: 20, lg: 24 };

export const IconButton = forwardRef<View, IconButtonProps>(function IconButton(
  { icon, variant = 'ghost', size = 'md', disabled = false, style, onPress, ...rest },
  ref,
) {
  const { theme } = useUnistyles();
  const colors = iconButtonColors(theme.colors, variant, disabled);

  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [
        {
          width: SIZE_PX[size],
          height: SIZE_PX[size],
          borderRadius: theme.radius.md,
          backgroundColor: colors.bg,
          borderColor: colors.border ?? undefined,
          borderWidth: colors.border ? 1 : 0,
          alignItems: 'center',
          justifyContent: 'center',
          opacity: disabled ? 0.6 : pressed ? 0.7 : 1,
        },
        style,
      ]}
      {...rest}
    >
      {icon({ color: colors.fg, size: ICON_PX[size] })}
    </Pressable>
  );
});

function iconButtonColors(
  c: ReturnType<typeof useUnistyles>['theme']['colors'],
  variant: ButtonVariant,
  disabled: boolean,
): { bg: string; fg: string; border: string | null } {
  if (disabled) {
    return {
      bg: c.control.disabledBackground,
      fg: c.control.disabledText,
      border: null,
    };
  }
  switch (variant) {
    case 'primary':
      return { bg: c.brand.primary, fg: c.brand.onPrimary, border: null };
    case 'secondary':
      return { bg: c.surface.card, fg: c.brand.primary, border: c.brand.primaryBorder };
    case 'ghost':
      return { bg: 'transparent', fg: c.content.primary, border: null };
    case 'destructive':
      return { bg: c.feedback.danger.base, fg: c.brand.onPrimary, border: null };
  }
}
