// Typography primitives. Per D-02 spec: Display / Title / Body / Caption +
// supporting variants. Each variant maps 1:1 to a `typography.styles.*`
// entry in `@wandolo/tokens` — single source of truth for size / lineHeight /
// fontFamily / letterSpacing.
//
// Implementation choices:
//   - Wraps RN's `<Text>` so consumers can still pass standard Text props
//     (numberOfLines, onPress, accessibilityRole, etc.).
//   - Style merge order: token base → caller `style` (caller wins).
//   - Color comes from the active theme via `useUnistyles()` (A-07).
//   - One file, multiple named exports — typography is a closed set of
//     variants and adding new ones means editing the tokens, not this file.

import { forwardRef } from 'react';
import { Text, type TextProps, type TextStyle } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { typography } from '@wandolo/tokens';

type Variant = keyof typeof typography.styles;

interface TypographyProps extends TextProps {
  /** Token-defined variant. */
  variant: Variant;
  /** Override text color. Defaults to `theme.colors.foreground`. */
  color?: string;
}

const TypographyRoot = forwardRef<Text, TypographyProps>(function TypographyRoot(
  { variant, color, style, ...rest },
  ref,
) {
  const { theme } = useUnistyles();
  const base = typography.styles[variant] as TextStyle;
  const merged: TextStyle = {
    ...base,
    color: color ?? theme.colors.content.primary,
  };
  return <Text ref={ref} style={[merged, style]} {...rest} />;
});

// ─── Named variant components ──────────────────────────────────────────────
// Thin wrappers — caller never has to remember the variant string.
// Defined via a small helper so adding a new variant is one line.

type VariantProps = Omit<TypographyProps, 'variant'>;

function variantComponent(variant: Variant, displayName: string) {
  const Component = forwardRef<Text, VariantProps>(function Component(props, ref) {
    return <TypographyRoot ref={ref} variant={variant} {...props} />;
  });
  Component.displayName = displayName;
  return Component;
}

export const Display1 = variantComponent('display1', 'Display1');
export const Display2 = variantComponent('display2', 'Display2');
export const Display3 = variantComponent('display3', 'Display3');
export const SerifMd = variantComponent('serifMd', 'SerifMd');
export const SerifSm = variantComponent('serifSm', 'SerifSm');
export const Title1 = variantComponent('title1', 'Title1');
export const Title2 = variantComponent('title2', 'Title2');
export const Title3 = variantComponent('title3', 'Title3');
export const Body = variantComponent('body', 'Body');
export const BodySm = variantComponent('bodySm', 'BodySm');
export const Caption = variantComponent('caption', 'Caption');
export const Overline = variantComponent('overline', 'Overline');
export const Mono = variantComponent('mono', 'Mono');
export const MonoSm = variantComponent('monoSm', 'MonoSm');
export const ButtonText = variantComponent('button', 'ButtonText');

// Escape hatch for one-off variants not promoted to a named export.
export { TypographyRoot as Typography };
export type { Variant as TypographyVariant };
