// Learning paths list — L-02.
//
// Renders the user's available paths with per-user progress + locked badge
// for premium paths. Tap → /paths/[idOrSlug] detail.

import { Stack, router } from 'expo-router';
import { FlatList, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { Lock } from 'lucide-react-native';
import { AppImage as Image } from '@/components/app-image';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { EMPTY_STATE_PRESETS } from '@/components/empty-state-presets';
import { ErrorState } from '@/components/error-state';
import { ERROR_STATE_PRESETS } from '@/components/error-state-presets';
import { Skeleton } from '@/components/skeleton';
import { Body, Caption, Title1 } from '@/components/typography';
import { usePathsList } from '@/query/hooks/usePaths';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import { useAuthStore } from '@/stores/auth';

export default function PathsListScreen() {
  const { theme } = useUnistyles();
  const user = useAuthStore((s) => s.user);
  const { data, isLoading, isError, refetch } = usePathsList(Boolean(user));
  const { refreshing, onRefresh } = usePullRefresh(refetch);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.surface.background }}>
      <Stack.Screen options={{ headerShown: true, title: 'Learning Paths' }} />
      {isLoading ? (
        <View style={{ padding: theme.spacing.base, gap: theme.spacing.sm }}>
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} width="100%" height={140} borderRadius={theme.radius.card} />
          ))}
        </View>
      ) : isError || !data ? (
        <ErrorState
          {...ERROR_STATE_PRESETS.networkError}
          action={{ label: 'Retry', onPress: () => void refetch() }}
        />
      ) : data.items.length === 0 ? (
        <EmptyState
          {...EMPTY_STATE_PRESETS.journal}
          title="No paths yet"
          description="Curated learning paths arrive with the next content drop."
        />
      ) : (
        <FlatList
          data={data.items}
          keyExtractor={(p) => p.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          contentContainerStyle={{ padding: theme.spacing.base, gap: theme.spacing.sm }}
          ItemSeparatorComponent={() => <View style={{ height: theme.spacing.sm }} />}
          renderItem={({ item }) => (
            <Card
              padding="none"
              onPress={() => router.push(`/paths/${item.slug}`)}
              style={{ overflow: 'hidden', opacity: item.locked ? 0.6 : 1 }}
            >
              {item.coverImageUrl ? (
                <Image
                  source={{ uri: item.coverImageUrl }}
                  style={{ width: '100%', aspectRatio: 16 / 9 }}
                  contentFit="cover"
                  accessibilityIgnoresInvertColors
                />
              ) : null}
              <View style={{ padding: theme.spacing.base, gap: theme.spacing.xs }}>
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: theme.spacing.sm,
                  }}
                >
                  <Title1 style={{ flex: 1 }}>{item.title}</Title1>
                  {item.locked ? (
                    <Lock size={18} color={theme.colors.content.tertiary} />
                  ) : null}
                </View>
                {item.description ? (
                  <Body color={theme.colors.content.secondary} numberOfLines={2}>
                    {item.description}
                  </Body>
                ) : null}
                <ProgressBar progress={item.progress} />
                <Caption color={theme.colors.content.tertiary}>
                  {item.progress}% complete
                  {item.estimatedMinutes != null
                    ? ` · ~${item.estimatedMinutes} min`
                    : ''}
                </Caption>
              </View>
            </Card>
          )}
        />
      )}
    </SafeAreaView>
  );
}

function ProgressBar({ progress }: { progress: number }) {
  const { theme } = useUnistyles();
  return (
    <View
      style={{
        height: 6,
        width: '100%',
        backgroundColor: theme.colors.surface.inset,
        borderRadius: 3,
        overflow: 'hidden',
        marginTop: theme.spacing.xs,
      }}
    >
      <View
        style={{
          width: `${Math.max(0, Math.min(100, progress))}%`,
          height: '100%',
          backgroundColor: theme.colors.brand.primary,
        }}
      />
    </View>
  );
}
