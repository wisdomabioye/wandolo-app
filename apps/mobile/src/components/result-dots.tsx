// Per-question pass/fail dots. 5 dots wide, jade ✓ / persimmon-error ✗ /
// neutral when not yet answered.

import { Check, X } from 'lucide-react-native';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';

export interface ResultDotsProps {
  /** One entry per question. `null` = unanswered / no result. */
  outcomes: readonly (boolean | null)[];
  size?: number;
  style?: StyleProp<ViewStyle>;
}

const DEFAULT_SIZE = 32;

export function ResultDots({ outcomes, size = DEFAULT_SIZE, style }: ResultDotsProps) {
  const { theme } = useUnistyles();
  return (
    <View
      accessibilityLabel={summary(outcomes)}
      style={[
        { flexDirection: 'row', gap: theme.spacing.sm, justifyContent: 'center' },
        style,
      ]}
    >
      {outcomes.map((o, i) => {
        const palette = paletteFor(o, theme.colors);
        return (
          <View
            key={i}
            style={{
              width: size,
              height: size,
              borderRadius: size / 2,
              backgroundColor: palette.bg,
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {o === true ? <Check size={size * 0.5} color={palette.fg} strokeWidth={3} /> : null}
            {o === false ? <X size={size * 0.5} color={palette.fg} strokeWidth={3} /> : null}
          </View>
        );
      })}
    </View>
  );
}

function summary(outcomes: readonly (boolean | null)[]): string {
  const correct = outcomes.filter((o) => o === true).length;
  return `Result: ${correct} of ${outcomes.length} correct`;
}

function paletteFor(
  o: boolean | null,
  c: ReturnType<typeof useUnistyles>['theme']['colors'],
): { bg: string; fg: string } {
  if (o === true) return { bg: c.feedback.success.surface, fg: c.feedback.success.base };
  if (o === false) return { bg: c.feedback.danger.surface, fg: c.feedback.danger.base };
  return { bg: c.surface.inset, fg: c.content.tertiary };
}
