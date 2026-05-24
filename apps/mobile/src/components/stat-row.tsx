// StatRow — labelled numeric stat used in country quick-stats and the
// profile screen. Number rendered in Mono font per `tokens.jsx` convention.

import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Caption, Mono } from './typography';

export interface StatRowProps {
  label: string;
  value: string;
  style?: StyleProp<ViewStyle>;
}

export function StatRow({ label, value, style }: StatRowProps) {
  const { theme } = useUnistyles();
  return (
    <View style={[{ alignItems: 'center', flex: 1 }, style]}>
      <Mono>{value}</Mono>
      <Caption color={theme.colors.content.tertiary}>{label}</Caption>
    </View>
  );
}
