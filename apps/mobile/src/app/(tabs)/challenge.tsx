// Challenge tab home (H-00). Quick Challenge CTA → country picker → intro;
// weekly-challenge card; recent-results feed;
// summary stats from the progress store.

import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { Brain, CalendarClock } from 'lucide-react-native';
import {
  type ChallengeResultEntry,
  formatNumber,
  formatRelativeDay,
} from '@wandolo/shared';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { CountryPickerModal } from '@/components/country-picker-modal';
import { EmptyState } from '@/components/empty-state';
import { EMPTY_STATE_PRESETS } from '@/components/empty-state-presets';
import { Skeleton } from '@/components/skeleton';
import { StatRow } from '@/components/stat-row';
import { Body, Caption, Mono, Overline, Title2, Title3 } from '@/components/typography';
import { useProgressStats } from '@/query/hooks/useProgressStats';
import { useRecentChallengeResults } from '@/query/hooks/useRecentChallengeResults';
import { usePullRefresh } from '@/hooks/usePullRefresh';

/** Recent attempts shown on the tab home; the feed itself holds more. */
const RECENT_DISPLAY_COUNT = 5;
const FLAG_SIZE = 40;

export default function ChallengeScreen() {
  const { theme } = useUnistyles();
  const stats = useProgressStats();
  const recent = useRecentChallengeResults();
  const { refreshing, onRefresh } = usePullRefresh(() =>
    Promise.all([stats.refetch(), recent.refetch()]),
  );
  const [pickerOpen, setPickerOpen] = useState(false);

  function handlePick(code: string): void {
    setPickerOpen(false);
    router.push(`/challenge/${code}`);
  }

  const results = recent.data?.results.slice(0, RECENT_DISPLAY_COUNT) ?? [];

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.colors.surface.background }}
      edges={['top', 'left', 'right']}
    >
      <ScrollView
        contentContainerStyle={{ padding: theme.spacing.lg, gap: theme.spacing.lg }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <Title2>Challenge</Title2>

        <Button
          label="Take a Quick Challenge"
          size="lg"
          block
          onPress={() => setPickerOpen(true)}
        />

        <Pressable onPress={() => router.push('/weekly-challenge')} accessibilityRole="button">
          <Card padding="base" style={{ gap: theme.spacing.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
              <CalendarClock size={20} color={theme.colors.content.secondary} />
              <Title3 style={{ flex: 1 }}>Weekly Challenge</Title3>
            </View>
            <Body color={theme.colors.content.secondary}>
              A fresh 10-question quiz every week, one attempt.
            </Body>
          </Card>
        </Pressable>

        <Pressable onPress={() => router.push('/practice')} accessibilityRole="button">
          <Card padding="base" style={{ gap: theme.spacing.sm }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
              <Brain size={20} color={theme.colors.content.secondary} />
              <Title3 style={{ flex: 1 }}>Practice</Title3>
            </View>
            <Body color={theme.colors.content.secondary}>
              Pick a topic, or go back over what you missed.
            </Body>
          </Card>
        </Pressable>

        {/* Summary stats . */}
        <Section title="YOUR CHALLENGE STATS">
          {stats.isLoading ? (
            <Skeleton width="100%" height={72} borderRadius={theme.radius.card} />
          ) : stats.isError || !stats.data ? (
            <Card padding="base">
              <Body color={theme.colors.content.tertiary}>
                Couldn&apos;t load your stats. Pull to refresh or try again later.
              </Body>
            </Card>
          ) : (
            <Card padding="base">
              <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: theme.spacing.sm }}>
                <StatRow label="Completed" value={formatNumber(stats.data.challengesCompleted)} />
                <StatRow label="Perfect" value={formatNumber(stats.data.perfectScoresCount)} />
                <StatRow
                  label="Avg score"
                  value={`${Math.round(stats.data.averageChallengeScore * 100)}%`}
                />
              </View>
            </Card>
          )}
        </Section>

        {/* Recent results. */}
        <Section title="RECENT RESULTS">
          {recent.isLoading ? (
            <View style={{ gap: theme.spacing.sm }}>
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} width="100%" height={64} borderRadius={theme.radius.card} />
              ))}
            </View>
          ) : results.length === 0 ? (
            <EmptyState
              {...EMPTY_STATE_PRESETS.noAchievements}
              title="No challenges yet"
              description="Take your first challenge to see results here."
              action={{ label: 'Start a challenge', onPress: () => setPickerOpen(true) }}
            />
          ) : (
            <View style={{ gap: theme.spacing.sm }}>
              {results.map((r) => (
                <ResultRow key={r.id} result={r} />
              ))}
            </View>
          )}
        </Section>
      </ScrollView>

      <CountryPickerModal
        visible={pickerOpen}
        onSelect={handlePick}
        onClose={() => setPickerOpen(false)}
      />
    </SafeAreaView>
  );
}

function ResultRow({ result }: { result: ChallengeResultEntry }) {
  const { theme } = useUnistyles();
  const perfect = result.score === result.totalQuestions;
  return (
    <Card
      padding="base"
      onPress={() => router.push(`/country/${result.country.code}`)}
      accessibilityLabel={`${result.country.name}, scored ${result.score} of ${result.totalQuestions}`}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
        <Image
          source={{ uri: result.country.flagUrl ?? '' }}
          style={{ width: FLAG_SIZE, height: FLAG_SIZE, borderRadius: theme.radius.sm }}
          contentFit="cover"
          accessibilityIgnoresInvertColors
        />
        <View style={{ flex: 1, gap: 2 }}>
          <Title3 numberOfLines={1}>{result.country.name}</Title3>
          <Caption color={theme.colors.content.tertiary}>
            {formatRelativeDay(result.completedAt)}
          </Caption>
        </View>
        <Mono
          color={perfect ? theme.colors.feedback.success.text : theme.colors.content.primary}
        >
          {result.score}/{result.totalQuestions}
        </Mono>
      </View>
    </Card>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const { theme } = useUnistyles();
  return (
    <View style={{ gap: theme.spacing.sm }}>
      <Overline color={theme.colors.content.tertiary} style={{ paddingHorizontal: theme.spacing.sm }}>
        {title}
      </Overline>
      {children}
    </View>
  );
}
