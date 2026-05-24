// Onboarding screen 2 (Discover preview). Per D-08 + `08-ONBOARDING §3 Screen 2`.

import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Button } from '@/components/button';
import { DiscoveryCard } from '@/components/cards/discovery-card';
import { PagerDots } from '@/components/pager-dots';
import { Display2, Body } from '@/components/typography';
import { ONBOARDING_PAGER_COUNT } from '@/onboarding/config';
import { ONBOARDING_SAMPLE_DISCOVERY } from '@/onboarding/sample';

export default function OnboardingDiscoverScreen() {
  const router = useRouter();
  const { theme } = useUnistyles();
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.colors.surface.background }}
    >
      <View style={{ flex: 1, justifyContent: 'space-between', padding: theme.spacing.lg }}>
        <View style={{ flex: 1, justifyContent: 'center', gap: theme.spacing.lg }}>
          <DiscoveryCard {...ONBOARDING_SAMPLE_DISCOVERY} />
        </View>
        <View style={{ gap: theme.spacing.base, alignItems: 'center' }}>
          <Display2 style={{ textAlign: 'center' }}>Daily Discoveries</Display2>
          <Body
            color={theme.colors.content.secondary}
            style={{ textAlign: 'center', paddingHorizontal: theme.spacing.lg }}
          >
            Every day we surface a new country with a quick fact you can share.
          </Body>
        </View>
        <View style={{ gap: theme.spacing.lg, alignItems: 'center' }}>
          <Button
            label="Continue"
            block
            onPress={() => router.push('/onboarding/challenge')}
          />
          <PagerDots count={ONBOARDING_PAGER_COUNT} activeIndex={1} />
        </View>
      </View>
    </SafeAreaView>
  );
}
