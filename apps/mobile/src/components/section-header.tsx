// SectionHeader — title + optional right-aligned CTA. Used between
// scroll sections on the Explore / Profile / Journal screens.

import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Title2, ButtonText } from './typography';

export interface SectionHeaderProps {
  title: string;
  /** Optional CTA — "See all", "Edit", etc. */
  action?: { label: string; onPress: () => void };
  style?: StyleProp<ViewStyle>;
}

export function SectionHeader({ title, action, style }: SectionHeaderProps) {
  const { theme } = useUnistyles();
  return (
    <View
      style={[
        { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
        style,
      ]}
    >
      <Title2>{title}</Title2>
      {action ? (
        <Pressable accessibilityRole="button" onPress={action.onPress} hitSlop={8}>
          <ButtonText color={theme.colors.brand.primary}>{action.label}</ButtonText>
        </Pressable>
      ) : null}
    </View>
  );
}
