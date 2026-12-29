// Achievements list — I-10. Locked + unlocked with progress bars.

import { Stack } from 'expo-router';
import { useState } from 'react';
import { FlatList, RefreshControl, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { Award, Lock, Share2 } from 'lucide-react-native';
import type { AchievementWithStatus } from '@wandolo/shared';
import { Card } from '@/components/card';
import { IconButton } from '@/components/icon-button';
import { CardPreview } from '@/components/share/card-preview';
import { EmptyState } from '@/components/empty-state';
import { EMPTY_STATE_PRESETS } from '@/components/empty-state-presets';
import { ErrorState } from '@/components/error-state';
import { ERROR_STATE_PRESETS } from '@/components/error-state-presets';
import { Skeleton } from '@/components/skeleton';
import { Body, Caption, Title3 } from '@/components/typography';
import { useAchievements } from '@/query/hooks/useAchievements';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import { badgeCard, type CardContent } from '@/share/cards';

export default function AchievementsScreen() {
  const { theme } = useUnistyles();
  const { data, isLoading, isError, refetch } = useAchievements();
  const { refreshing, onRefresh } = usePullRefresh(refetch);
  const [card, setCard] = useState<CardContent | null>(null);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.surface.background }}>
      <Stack.Screen options={{ headerShown: true, title: 'Achievements' }} />
      {isLoading ? (
        <View style={{ padding: theme.spacing.base, gap: theme.spacing.sm }}>
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} width="100%" height={80} borderRadius={theme.radius.card} />
          ))}
        </View>
      ) : isError || !data ? (
        <ErrorState
          {...ERROR_STATE_PRESETS.loadFailed}
          action={{ label: 'Retry', onPress: () => void refetch() }}
        />
      ) : data.items.length === 0 ? (
        <EmptyState {...EMPTY_STATE_PRESETS.noAchievements} />
      ) : (
        <FlatList
          data={data.items}
          keyExtractor={(a) => a.id}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
          contentContainerStyle={{ padding: theme.spacing.base, gap: theme.spacing.sm }}
          ItemSeparatorComponent={() => <View style={{ height: theme.spacing.sm }} />}
          renderItem={({ item }) => <Row item={item} onShare={() => setCard(badgeCard(item))} />}
        />
      )}
      <CardPreview content={card} onClose={() => setCard(null)} />
    </SafeAreaView>
  );
}

function Row({ item, onShare }: { item: AchievementWithStatus; onShare: () => void }) {
  const { theme } = useUnistyles();
  const Icon = item.unlocked ? Award : Lock;
  const iconColor = item.unlocked
    ? theme.colors.feedback.success.base
    : theme.colors.content.tertiary;
  return (
    <Card padding="base" style={{ opacity: item.unlocked ? 1 : 0.85 }}>
      <View style={{ flexDirection: 'row', gap: theme.spacing.sm, alignItems: 'center' }}>
        <Icon size={28} color={iconColor} strokeWidth={2} />
        <View style={{ flex: 1, gap: theme.spacing.xs }}>
          <Title3>{item.title}</Title3>
          <Body color={theme.colors.content.secondary}>{item.description}</Body>
          <ProgressBar progress={item.progress} unlocked={item.unlocked} />
          <Caption color={theme.colors.content.tertiary}>
            {item.unlocked ? 'Unlocked' : `${item.progress}% complete`}
            {` · +${item.xpReward} XP`}
          </Caption>
        </View>
        {item.unlocked ? (
          <IconButton
            accessibilityLabel={`Share ${item.title}`}
            icon={({ size, color }) => <Share2 size={size} color={color} />}
            onPress={onShare}
          />
        ) : null}
      </View>
    </Card>
  );
}

function ProgressBar({ progress, unlocked }: { progress: number; unlocked: boolean }) {
  const { theme } = useUnistyles();
  return (
    <View
      style={{
        height: 4,
        width: '100%',
        backgroundColor: theme.colors.surface.inset,
        borderRadius: 2,
        overflow: 'hidden',
        marginTop: theme.spacing.xs,
      }}
    >
      <View
        style={{
          width: `${Math.max(0, Math.min(100, progress))}%`,
          height: '100%',
          backgroundColor: unlocked
            ? theme.colors.feedback.success.base
            : theme.colors.brand.primary,
        }}
      />
    </View>
  );
}
