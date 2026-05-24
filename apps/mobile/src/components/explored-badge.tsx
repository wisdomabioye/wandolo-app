// "Explored" jade pill. Pure presentation, used on every surface that
// shows a country's explored status (Discovery card hero, country detail
// hero, etc.). One source of truth so the pill never drifts in color, icon,
// or copy.

import { Check } from 'lucide-react-native';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Caption } from './typography';

export interface ExploredBadgeProps {
  label?: string;
  style?: StyleProp<ViewStyle>;
}

export function ExploredBadge({ label = 'Explored', style }: ExploredBadgeProps) {
  const { theme } = useUnistyles();
  return (
    <View
      accessibilityLabel={label}
      style={[
        {
          flexDirection: 'row',
          alignItems: 'center',
          alignSelf: 'flex-start',
          gap: theme.spacing.xs,
          backgroundColor: theme.colors.feedback.success.surface,
          paddingHorizontal: theme.spacing.sm,
          paddingVertical: theme.spacing.xs,
          borderRadius: theme.radius.pill,
        },
        style,
      ]}
    >
      <Check size={14} color={theme.colors.feedback.success.base} strokeWidth={3} />
      <Caption color={theme.colors.feedback.success.base}>{label}</Caption>
    </View>
  );
}
