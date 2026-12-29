// What stands in for the countries while they load, or when they can't.

import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { ErrorState } from '@/components/error-state';
import { ERROR_STATE_PRESETS } from '@/components/error-state-presets';
import { Skeleton } from '@/components/skeleton';

export function AtlasPending({ isError, refetch }: { isError: boolean; refetch: () => unknown }) {
  const { theme } = useUnistyles();
  if (isError) {
    return (
      <ErrorState
        {...ERROR_STATE_PRESETS.loadFailed}
        action={{ label: 'Retry', onPress: () => void refetch() }}
      />
    );
  }
  return (
    <View style={{ padding: theme.spacing.base, gap: theme.spacing.sm }}>
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} width="100%" height={72} borderRadius={theme.radius.card} />
      ))}
    </View>
  );
}
