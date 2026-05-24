// Chip primitive. Per D-03 spec. Smaller pill-shaped tag, optional icon,
// selected state. Used for filters, multi-select, and small status pills.

import { forwardRef } from 'react';
import {
  Pressable,
  View,
  type PressableProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Caption } from './typography';

export interface ChipProps extends Omit<PressableProps, 'style' | 'children'> {
  label: string;
  selected?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const Chip = forwardRef<View, ChipProps>(function Chip(
  { label, selected = false, leftIcon, rightIcon, disabled = false, style, onPress, ...rest },
  ref,
) {
  const { theme } = useUnistyles();
  const c = theme.colors;
  const bg = selected ? c.control.selectedBackground : c.surface.card;
  const fg = selected ? c.brand.primary : c.content.primary;
  const border = selected ? c.control.selectedBorder : c.border.subtle;

  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        {
          height: 28,
          paddingHorizontal: theme.spacing.md,
          borderRadius: theme.radius.xl,
          backgroundColor: bg,
          borderColor: border,
          borderWidth: 1,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: theme.spacing.xs,
          opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
        },
        style,
      ]}
      {...rest}
    >
      {leftIcon}
      <Caption color={fg}>{label}</Caption>
      {rightIcon}
    </Pressable>
  );
});
