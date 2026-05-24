import { Stack } from 'expo-router';

/** Onboarding stack — no header, white bg, slide animation between screens. */
export default function OnboardingLayout() {
  return (
    <Stack
      screenOptions={{
        headerShown: false,
        animation: 'slide_from_right',
      }}
    />
  );
}
