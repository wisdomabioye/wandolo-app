// Leaderboard screen — J-04 + J-05. Global all-time board (the weekly competition
// is Leagues) + a Friends board (J-02) toggled via scope chips. Sticky "your rank"
// footer when the caller isn't in the visible list.

import { Stack, router } from 'expo-router';
import { useEffect, useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { formatNumber, type LeaderboardScope } from '@wandolo/shared';
import { useUnistyles } from 'react-native-unistyles';
import { Card } from '@/components/card';
import { Chip } from '@/components/chip';
import { EmptyState } from '@/components/empty-state';
import { EMPTY_STATE_PRESETS } from '@/components/empty-state-presets';
import { ErrorState } from '@/components/error-state';
import { ERROR_STATE_PRESETS } from '@/components/error-state-presets';
import { Skeleton } from '@/components/skeleton';
import { Body, Caption, Mono, Title3 } from '@/components/typography';
import { useLeaderboard } from '@/query/hooks/useLeaderboard';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import { useAuthStore } from '@/stores/auth';
import { useSignInPromptStore } from '@/stores/signInPrompt';

const MEDAL_BY_RANK: Record<number, string> = {
  1: '🥇',
  2: '🥈',
  3: '🥉',
};

const SCOPES: { key: LeaderboardScope; label: string }[] = [
  { key: 'global', label: 'Global' },
  { key: 'friends', label: 'Friends' },
];

export default function LeaderboardScreen() {
  const { theme } = useUnistyles();
  const user = useAuthStore((s) => s.user);
  const [scope, setScope] = useState<LeaderboardScope>('global');
  const { data, isLoading, isError, refetch } = useLeaderboard(scope, 20, Boolean(user));
  const { refreshing, onRefresh } = usePullRefresh(refetch);

  // Ambient: requesting an anonymous user sign in once per cooldown window
  // when they view the leaderboard — they'd otherwise see their entry
  // without realizing the rank doesn't persist across reinstall.
  useEffect(() => {
    useSignInPromptStore.getState().requestPrompt('leaderboard-view');
  }, []);

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.colors.surface.background }}
      edges={['top']}
    >
      <Stack.Screen options={{ headerShown: true, title: 'Leaderboard' }} />

      <View
        style={{
          flexDirection: 'row',
          gap: theme.spacing.sm,
          paddingHorizontal: theme.spacing.base,
          paddingTop: theme.spacing.sm,
        }}
      >
        {SCOPES.map((s) => (
          <Chip
            key={s.key}
            label={s.label}
            selected={scope === s.key}
            onPress={() => setScope(s.key)}
          />
        ))}
      </View>

      {isLoading ? (
        <View style={{ padding: theme.spacing.base, gap: theme.spacing.sm }}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} width="100%" height={64} borderRadius={theme.radius.card} />
          ))}
        </View>
      ) : isError || !data ? (
        <ErrorState
          {...ERROR_STATE_PRESETS.networkError}
          action={{ label: 'Retry', onPress: () => void refetch() }}
        />
      ) : data.entries.length === 0 ? (
        <EmptyState
          {...EMPTY_STATE_PRESETS.noAchievements}
          title="Leaderboard is empty"
          description="Earn XP by exploring or taking challenges to appear here."
          action={{
            label: 'Explore countries',
            onPress: () => router.replace('/(tabs)/discover'),
          }}
        />
      ) : (
        <FlatList
          data={data.entries}
          keyExtractor={(e) => e.userId}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          contentContainerStyle={{ padding: theme.spacing.base, gap: theme.spacing.sm }}
          ItemSeparatorComponent={() => <View style={{ height: theme.spacing.xs }} />}
          ListHeaderComponent={
            scope === 'friends' && data.entries.length <= 1 ? (
              <Caption
                color={theme.colors.content.tertiary}
                style={{ textAlign: 'center', paddingBottom: theme.spacing.sm }}
              >
                It&apos;s just you here for now — add friends to compare your XP.
              </Caption>
            ) : null
          }
          renderItem={({ item }) => {
            const isMe = user?.id === item.userId;
            return (
              <Card
                padding="base"
                style={{
                  backgroundColor: isMe
                    ? theme.colors.feedback.warning.surface
                    : theme.colors.surface.card,
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: theme.spacing.sm,
                  }}
                >
                  <View style={{ width: 36, alignItems: 'center' }}>
                    {MEDAL_BY_RANK[item.rank] ? (
                      <Body>{MEDAL_BY_RANK[item.rank]}</Body>
                    ) : (
                      <Mono color={theme.colors.content.tertiary}>{item.rank}</Mono>
                    )}
                  </View>
                  <View style={{ flex: 1 }}>
                    <Title3 numberOfLines={1}>
                      {item.displayName}
                      {isMe ? ' · You' : ''}
                    </Title3>
                  </View>
                  <Mono color={theme.colors.brand.primary}>{formatNumber(item.xpTotal)}</Mono>
                </View>
              </Card>
            );
          }}
          ListFooterComponent={
            data.caller && !data.entries.some((e) => e.userId === user?.id) ? (
              <View style={{ marginTop: theme.spacing.base }}>
                <Card
                  padding="base"
                  style={{ backgroundColor: theme.colors.feedback.warning.surface }}
                >
                  <View
                    style={{
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: theme.spacing.sm,
                    }}
                  >
                    <Mono color={theme.colors.content.primary}>#{data.caller.rank}</Mono>
                    <Title3 style={{ flex: 1 }}>You</Title3>
                    <Mono color={theme.colors.brand.primary}>
                      {formatNumber(data.caller.xpTotal)}
                    </Mono>
                  </View>
                </Card>
              </View>
            ) : !data.caller ? (
              <Caption
                color={theme.colors.content.tertiary}
                style={{ textAlign: 'center', paddingTop: theme.spacing.base }}
              >
                Earn XP to appear on the leaderboard.
              </Caption>
            ) : null
          }
        />
      )}
    </SafeAreaView>
  );
}
