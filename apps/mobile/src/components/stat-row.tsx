// StatRow — labelled numeric stat used in country quick-stats and the
// profile screen.

import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Caption, Title2 } from './typography';

export interface StatRowProps {
  label: string;
  value: string;
  style?: StyleProp<ViewStyle>;
}

export function StatRow({ label, value, style }: StatRowProps) {
  const { theme } = useUnistyles();
  return (
    <View style={[{ alignItems: 'center', flex: 1 }, style]}>
      <Title2>{value}</Title2>
      <Caption color={theme.colors.content.tertiary}>{label}</Caption>
    </View>
  );
}
