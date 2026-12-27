// Onboarding screen 4 — start exploring. There are no accounts, so this just
// marks onboarding done; OnboardingGate then redirects to /(tabs).

import { SafeAreaView } from 'react-native-safe-area-context';
import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Button } from '@/components/button';
import { PagerDots } from '@/components/pager-dots';
import { Display1, Body } from '@/components/typography';
import { useUiStore } from '@/stores/ui';
import { ONBOARDING_PAGER_COUNT } from '@/onboarding/config';

export default function OnboardingStartScreen() {
  const { theme } = useUnistyles();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.surface.background }}>
      <View style={{ flex: 1, justifyContent: 'space-between', padding: theme.spacing.lg }}>
        <View style={{ flex: 1, justifyContent: 'center', gap: theme.spacing.base }}>
          <Display1 style={{ textAlign: 'center' }}>Ready to Explore?</Display1>
          <Body
            color={theme.colors.content.secondary}
            style={{ textAlign: 'center', paddingHorizontal: theme.spacing.lg }}
          >
            No sign-up needed. Your progress stays on this phone, and you can
            back it up from your profile.
          </Body>
        </View>
        <Button
          label="Start Exploring"
          block
          onPress={() => useUiStore.getState().setOnboardingComplete(true)}
        />
        <View style={{ alignItems: 'center', paddingTop: theme.spacing.lg }}>
          <PagerDots count={ONBOARDING_PAGER_COUNT} activeIndex={3} />
        </View>
      </View>
    </SafeAreaView>
  );
}
