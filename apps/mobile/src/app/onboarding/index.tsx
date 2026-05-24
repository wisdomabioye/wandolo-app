// Onboarding screen 1 (Welcome). Per D-07 spec + `08-ONBOARDING §3 Screen 1`.

import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Button } from '@/components/button';
import { GlobeStub } from '@/components/globe-stub';
import { PagerDots } from '@/components/pager-dots';
import { Display1, Body } from '@/components/typography';
import { ONBOARDING_PAGER_COUNT } from '@/onboarding/config';

export default function OnboardingWelcomeScreen() {
  const router = useRouter();
  const { theme } = useUnistyles();
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.colors.surface.background }}
    >
      <View style={{ flex: 1, justifyContent: 'space-between', padding: theme.spacing.lg }}>
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <GlobeStub />
        </View>
        <View style={{ gap: theme.spacing.base, alignItems: 'center' }}>
          <Display1 style={{ textAlign: 'center' }}>Explore the World</Display1>
          <Body
            color={theme.colors.content.secondary}
            style={{ textAlign: 'center', paddingHorizontal: theme.spacing.lg }}
          >
            Discover countries, take fun challenges, and build a personal atlas of
            everywhere you&apos;ve been curious about.
          </Body>
        </View>
        <View style={{ gap: theme.spacing.lg, alignItems: 'center' }}>
          <Button
            label="Continue"
            block
            onPress={() => router.push('/onboarding/discover')}
          />
          <PagerDots count={ONBOARDING_PAGER_COUNT} activeIndex={0} />
        </View>
      </View>
    </SafeAreaView>
  );
}
