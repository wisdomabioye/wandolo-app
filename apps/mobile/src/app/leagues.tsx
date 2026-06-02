// League screen — the caller's weekly cohort (GET /leagues/me). Division badge,
// ranked standings with your row highlighted, and promotion (top N) /
// relegation (bottom N) zone lines. The weekly competition that replaced the
// flat "Weekly" leaderboard tab.

import { Stack } from 'expo-router';
import { FlatList, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { formatNumber, type LeagueMember } from '@wandolo/shared';
import { Card } from '@/components/card';
import { EmptyState } from '@/components/empty-state';
import { EMPTY_STATE_PRESETS } from '@/components/empty-state-presets';
import { ErrorState } from '@/components/error-state';
import { ERROR_STATE_PRESETS } from '@/components/error-state-presets';
import { Skeleton } from '@/components/skeleton';
import { Body, Caption, Mono, Title2, Title3 } from '@/components/typography';
import { useMyLeague } from '@/query/hooks/useMyLeague';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import { useAuthStore } from '@/stores/auth';
import { useSignInPromptStore } from '@/stores/signInPrompt';

const MEDAL_BY_RANK: Record<number, string> = { 1: '🥇', 2: '🥈', 3: '🥉' };

function divisionLabel(d: string): string {
  return `${d.charAt(0).toUpperCase()}${d.slice(1)} League`;
}

export default function LeaguesScreen() {
  const { theme } = useUnistyles();
  const user = useAuthStore((s) => s.user);
  const { data, isLoading, isError, refetch } = useMyLeague(Boolean(user));
  const { refreshing, onRefresh } = usePullRefresh(refetch);

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.colors.surface.background }}
      edges={['top']}
    >
      <Stack.Screen options={{ headerShown: true, title: 'League' }} />

      {isLoading ? (
        <View style={{ padding: theme.spacing.base, gap: theme.spacing.sm }}>
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} width="100%" height={56} borderRadius={theme.radius.card} />
          ))}
        </View>
      ) : isError ? (
        <ErrorState
          {...ERROR_STATE_PRESETS.networkError}
          action={{ label: 'Retry', onPress: () => void refetch() }}
        />
      ) : !data ? (
        // Anonymous callers aren't placed in a league.
        <EmptyState
          {...EMPTY_STATE_PRESETS.noAchievements}
          title="Join a league"
          description="Sign in and earn XP this week to compete against explorers in your division."
          action={{
            label: 'Sign in',
            onPress: () => useSignInPromptStore.getState().openPrompt('league-join'),
          }}
        />
      ) : (
        <FlatList
          data={data.members}
          keyExtractor={(m) => m.userId}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          ListHeaderComponent={
            <View style={{ paddingBottom: theme.spacing.sm }}>
              <Title2>{divisionLabel(data.division)}</Title2>
              <Caption color={theme.colors.content.tertiary}>
                {data.weekId} · top {data.promoteCount} promote
                {data.relegateCount > 0 ? ` · bottom ${data.relegateCount} relegate` : ''}
              </Caption>
            </View>
          }
          contentContainerStyle={{ padding: theme.spacing.base, gap: theme.spacing.xs }}
          renderItem={({ item }) => (
            <LeagueRow
              item={item}
              isMe={item.userId === user?.id}
              total={data.members.length}
              promoteCount={data.promoteCount}
              relegateCount={data.relegateCount}
            />
          )}
        />
      )}
    </SafeAreaView>
  );
}

function ZoneLine({ label, color }: { label: string; color: string }) {
  const { theme } = useUnistyles();
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: theme.spacing.sm,
        paddingVertical: theme.spacing.xs,
      }}
    >
      <View style={{ flex: 1, height: 1, backgroundColor: color }} />
      <Caption color={color}>{label}</Caption>
      <View style={{ flex: 1, height: 1, backgroundColor: color }} />
    </View>
  );
}

function LeagueRow({
  item,
  isMe,
  total,
  promoteCount,
  relegateCount,
}: {
  item: LeagueMember;
  isMe: boolean;
  total: number;
  promoteCount: number;
  relegateCount: number;
}) {
  const { theme } = useUnistyles();
  // Promotion line BELOW the last promote slot; relegation line ABOVE the first
  // relegate slot — only when the zones don't overlap in a small cohort.
  const relegateFromRank = total - relegateCount + 1;
  const showPromoteLine = promoteCount > 0 && item.rank === promoteCount && total > promoteCount;
  const showRelegateLine =
    relegateCount > 0 && item.rank === relegateFromRank && relegateFromRank > promoteCount;

  return (
    <View style={{ gap: theme.spacing.xs }}>
      {showRelegateLine ? (
        <ZoneLine label="Relegation" color={theme.colors.feedback.danger.base} />
      ) : null}
      <Card
        padding="base"
        style={{
          backgroundColor: isMe
            ? theme.colors.feedback.warning.surface
            : theme.colors.surface.card,
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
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
          <Mono color={theme.colors.brand.primary}>{formatNumber(item.weeklyXp)} XP</Mono>
        </View>
      </Card>
      {showPromoteLine ? (
        <ZoneLine label="Promotion" color={theme.colors.feedback.success.base} />
      ) : null}
    </View>
  );
}
