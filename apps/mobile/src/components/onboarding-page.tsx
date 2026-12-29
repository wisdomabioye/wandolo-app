// The layout of an onboarding screen: a picture, a heading, a line about it,
// the button onwards and where you are.

import { View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { ONBOARDING_PAGER_COUNT } from '@/onboarding/config';
import { Button } from './button';
import { PagerDots } from './pager-dots';
import { Body, Display2 } from './typography';

export function OnboardingPage({
  step,
  title,
  body,
  action,
  children,
}: {
  step: number;
  title: string;
  body: string;
  action: { label: string; onPress: () => void };
  /** The picture, in the space above the words. */
  children?: React.ReactNode;
}) {
  const { theme } = useUnistyles();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.surface.background }}>
      <View style={{ flex: 1, padding: theme.spacing.lg, gap: theme.spacing.lg }}>
        {/* Takes what is left, and gives way first on a short screen. */}
        <View style={{ flex: 1, alignItems: 'stretch', justifyContent: 'center', overflow: 'hidden' }}>
          {children}
        </View>
        <View style={{ gap: theme.spacing.md, paddingHorizontal: theme.spacing.base }}>
          <Display2 style={{ textAlign: 'center' }}>{title}</Display2>
          <Body color={theme.colors.content.secondary} style={{ textAlign: 'center' }}>
            {body}
          </Body>
        </View>
        <View style={{ gap: theme.spacing.lg, alignItems: 'center' }}>
          <Button label={action.label} block onPress={action.onPress} />
          <PagerDots count={ONBOARDING_PAGER_COUNT} activeIndex={step} />
        </View>
      </View>
    </SafeAreaView>
  );
}
