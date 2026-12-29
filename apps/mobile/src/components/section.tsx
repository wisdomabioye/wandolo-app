// A titled block of a screen, with an optional action beside the title.

import { Pressable, View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { ButtonText, Overline } from './typography';

export function Section({
  title,
  action,
  children,
}: {
  title: string;
  action?: { label: string; onPress: () => void };
  children: React.ReactNode;
}) {
  const { theme } = useUnistyles();
  return (
    <View style={{ gap: theme.spacing.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Overline color={theme.colors.content.tertiary}>{title.toUpperCase()}</Overline>
        {action ? (
          <Pressable accessibilityRole="button" onPress={action.onPress} hitSlop={8}>
            <ButtonText color={theme.colors.brand.primary}>{action.label}</ButtonText>
          </Pressable>
        ) : null}
      </View>
      {children}
    </View>
  );
}
