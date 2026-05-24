// Placeholder for in-flight screens. Used by tab stubs while their full
// implementations land in F-* / H-* / K-* stages.
//
// Single canonical shape so the placeholder is consistent and grep-able —
// search "ScreenPlaceholder" to find everything still TODO.

import { SafeAreaView } from 'react-native-safe-area-context';
import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Title2, Body, Caption } from './typography';

export interface ScreenPlaceholderProps {
  title: string;
  /** "Coming in F-04" — points to the stage that will land this screen. */
  stage: string;
  /** Optional one-line description of what the finished screen will do. */
  description?: string;
}

export function ScreenPlaceholder({ title, stage, description }: ScreenPlaceholderProps) {
  const { theme } = useUnistyles();
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.colors.surface.background }}
    >
      <View
        style={{
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          gap: theme.spacing.sm,
          paddingHorizontal: theme.spacing.lg,
        }}
      >
        <Title2>{title}</Title2>
        {description ? (
          <Body color={theme.colors.content.secondary} style={{ textAlign: 'center' }}>
            {description}
          </Body>
        ) : null}
        <Caption color={theme.colors.content.tertiary}>Coming in {stage}</Caption>
      </View>
    </SafeAreaView>
  );
}
