// A whole screen of the above, titled, so there is always a way back.

import { Stack } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { AtlasPending } from './atlas-pending';

export function AtlasPendingScreen({
  title,
  ...pending
}: React.ComponentProps<typeof AtlasPending> & { title: string }) {
  const { theme } = useUnistyles();
  return (
    <SafeAreaView
      edges={['bottom']}
      style={{ flex: 1, backgroundColor: theme.colors.surface.background }}
    >
      <Stack.Screen options={{ title, headerShown: true }} />
      <AtlasPending {...pending} />
    </SafeAreaView>
  );
}
