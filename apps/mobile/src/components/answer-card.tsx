// AnswerCard — drives every challenge question type.
//
// Two layouts via `variant`:
//   - 'text'  → label-only card (multiple_choice, true_false).
//   - 'image' → image fills the card; label is the accessibility label only
//     (flag_match: `imageUrl` is a flag; image_identify reuses 'text' for
//     option cards and renders the question image separately).
//
// Four states, all driven by the parent so the component stays pure:
//   default | selected | correct | incorrect
// Visual states map to brand tokens — no inline color literals.

import { Image } from 'expo-image';
import { Check, X } from 'lucide-react-native';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Body } from './typography';

export type AnswerCardState = 'default' | 'selected' | 'correct' | 'incorrect';
export type AnswerCardVariant = 'text' | 'image';

export interface AnswerCardProps {
  label: string;
  variant?: AnswerCardVariant;
  /** Required when variant='image'. Ignored for variant='text'. */
  imageUrl?: string | null;
  state?: AnswerCardState;
  /** Disabled = no press handler fires; visually unchanged unless state is set. */
  disabled?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const TEXT_MIN_HEIGHT = 56;
const FLAG_ASPECT = 1;

export function AnswerCard({
  label,
  variant = 'text',
  imageUrl,
  state = 'default',
  disabled = false,
  onPress,
  style,
  testID,
}: AnswerCardProps) {
  const { theme } = useUnistyles();
  const palette = paletteFor(state, theme.colors);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled, selected: state !== 'default' }}
      accessibilityLabel={label}
      disabled={disabled || !onPress}
      onPress={onPress}
      style={({ pressed }) => [
        {
          borderRadius: theme.radius.card,
          backgroundColor: palette.bg,
          borderWidth: 1,
          borderColor: palette.border,
          flexDirection: 'row',
          alignItems: 'center',
          gap: theme.spacing.sm,
          padding: theme.spacing.base,
          minHeight: variant === 'text' ? TEXT_MIN_HEIGHT : undefined,
          aspectRatio: variant === 'image' ? FLAG_ASPECT : undefined,
          opacity: pressed && !disabled ? 0.92 : 1,
        },
        style,
      ]}
      testID={testID}
    >
      {variant === 'image' && imageUrl ? (
        <Image
          source={{ uri: imageUrl }}
          // Fill the whole card (insets, not width/height %, so the card's
          // padding can't push the flag off-centre) and `contain` so the WHOLE
          // flag shows, centred — important for a flag-identification question.
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            borderRadius: theme.radius.card,
          }}
          contentFit="contain"
          accessibilityIgnoresInvertColors
        />
      ) : null}
      {variant === 'text' ? (
        <Body color={palette.fg} style={{ flex: 1 }}>
          {label}
        </Body>
      ) : null}
      <StateGlyph state={state} colors={palette} />
    </Pressable>
  );
}

interface Palette {
  bg: string;
  fg: string;
  border: string;
  icon: string;
}

function paletteFor(state: AnswerCardState, c: ReturnType<typeof useUnistyles>['theme']['colors']): Palette {
  switch (state) {
    case 'selected':
      return {
        bg: c.control.selectedBackground,
        fg: c.brand.primary,
        border: c.control.selectedBorder,
        icon: c.brand.primary,
      };
    case 'correct':
      return {
        bg: c.feedback.success.surface,
        fg: c.feedback.success.text,
        border: c.feedback.success.base,
        icon: c.feedback.success.base,
      };
    case 'incorrect':
      return {
        bg: c.feedback.danger.surface,
        fg: c.feedback.danger.text,
        border: c.feedback.danger.base,
        icon: c.feedback.danger.base,
      };
    case 'default':
    default:
      return {
        bg: c.surface.card,
        fg: c.content.primary,
        border: c.border.subtle,
        icon: c.content.tertiary,
      };
  }
}

function StateGlyph({ state, colors }: { state: AnswerCardState; colors: Palette }) {
  if (state === 'correct') {
    return (
      <View accessibilityLabel="Correct">
        <Check size={20} color={colors.icon} strokeWidth={3} />
      </View>
    );
  }
  if (state === 'incorrect') {
    return (
      <View accessibilityLabel="Incorrect">
        <X size={20} color={colors.icon} strokeWidth={3} />
      </View>
    );
  }
  return null;
}
