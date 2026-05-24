// Button primitive. Per D-03 spec.
//
// Variants:
//   - primary    — saffron-orange fill on brand surface, white text
//   - secondary  — surface fill with brand border, brand text
//   - ghost      — transparent, brand text only (used in toolbar contexts)
//   - destructive — error-red fill (per feedback.error tokens)
//
// Sizes: sm | md | lg — drive height, paddingX, font size.
//
// States: default | pressed | disabled | loading
//   - pressed   → opacity reduction via `pressed` style callback
//   - disabled  → control.disabled* tokens; pointerEvents=none
//   - loading   → ActivityIndicator inline; disabled while spinning

import { forwardRef } from 'react';
import {
  ActivityIndicator,
  Pressable,
  View,
  type GestureResponderEvent,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { ButtonText } from './typography';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'destructive';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends Omit<PressableProps, 'style' | 'children'> {
  label: string;
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  disabled?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Stretch to fill parent width. Default false. */
  block?: boolean;
}

const SIZE_HEIGHT: Record<ButtonSize, number> = { sm: 32, md: 44, lg: 52 };
const SIZE_PADDING_X: Record<ButtonSize, number> = { sm: 12, md: 16, lg: 20 };

export const Button = forwardRef<View, ButtonProps>(function Button(
  {
    label,
    variant = 'primary',
    size = 'md',
    loading = false,
    disabled = false,
    leftIcon,
    rightIcon,
    block = false,
    style,
    onPress,
    ...rest
  },
  ref,
) {
  const { theme } = useUnistyles();
  const colors = variantColors(theme.colors, variant, disabled);

  const baseStyle: ViewStyle = {
    height: SIZE_HEIGHT[size],
    paddingHorizontal: SIZE_PADDING_X[size],
    borderRadius: theme.radius.md,
    backgroundColor: colors.bg,
    borderColor: colors.border ?? undefined,
    borderWidth: colors.border ? 1 : 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: theme.spacing.sm,
    alignSelf: block ? 'stretch' : 'flex-start',
    opacity: disabled ? 0.6 : 1,
  };

  const isInactive = disabled || loading;

  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityState={{ disabled: isInactive, busy: loading }}
      disabled={isInactive}
      onPress={(e: GestureResponderEvent) => onPress?.(e)}
      style={({ pressed }) => [
        baseStyle,
        pressed && !isInactive ? { opacity: 0.85 } : null,
        style,
      ]}
      {...rest}
    >
      {loading ? (
        <ActivityIndicator size="small" color={colors.fg} />
      ) : (
        <>
          {leftIcon}
          <ButtonText color={colors.fg}>{label}</ButtonText>
          {rightIcon}
        </>
      )}
    </Pressable>
  );
});

interface VariantColors {
  bg: string;
  fg: string;
  border: string | null;
}

function variantColors(
  c: ReturnType<typeof useUnistyles>['theme']['colors'],
  variant: ButtonVariant,
  disabled: boolean,
): VariantColors {
  if (disabled) {
    return {
      bg: c.control.disabledBackground,
      fg: c.control.disabledText,
      border: variant === 'secondary' ? c.control.disabledBorder : null,
    };
  }
  switch (variant) {
    case 'primary':
      return { bg: c.brand.primary, fg: c.brand.onPrimary, border: null };
    case 'secondary':
      return { bg: c.surface.card, fg: c.brand.primary, border: c.brand.primaryBorder };
    case 'ghost':
      return { bg: 'transparent', fg: c.brand.primary, border: null };
    case 'destructive':
      // Solid danger surface + inverse text (same convention as the
      // primary button — onPrimary is the "text on saturated surface" token).
      return { bg: c.feedback.danger.base, fg: c.brand.onPrimary, border: null };
  }
}
