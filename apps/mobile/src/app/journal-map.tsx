// Journal world-map view (K-03). Highlights visited countries on Mapbox. The
// grid view (journal tab) remains the default; this is the visual companion.
// Requires @rnmapbox/maps + EXPO_PUBLIC_MAPBOX_TOKEN (falls back to a hint).

import { Stack } from 'expo-router';
import { Map as MapIcon } from 'lucide-react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { EmptyState } from '@/components/empty-state';
import { WorldMap } from '@/components/world-map';
import { getEnv } from '@/config/env';
import { useJournalList } from '@/query/hooks/useJournal';
import { useAuthStore } from '@/stores/auth';

export default function JournalMapScreen(): React.ReactElement {
  const { theme } = useUnistyles();
  const user = useAuthStore((s) => s.user);
  const { data } = useJournalList(1, 200, Boolean(user));
  const visitedCodes = (data?.items ?? []).map((e) => e.country.code);
  const hasToken = Boolean(getEnv().EXPO_PUBLIC_MAPBOX_TOKEN);

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.colors.surface.background }}
      edges={['top']}
    >
      <Stack.Screen options={{ headerShown: true, title: 'Visited map' }} />
      {hasToken ? (
        <WorldMap visitedCodes={visitedCodes} />
      ) : (
        <EmptyState
          Icon={MapIcon}
          title="Map not configured"
          description="Set EXPO_PUBLIC_MAPBOX_TOKEN to see your visited countries on the world map."
        />
      )}
    </SafeAreaView>
  );
}
