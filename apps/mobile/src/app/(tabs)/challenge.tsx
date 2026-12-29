// Challenge tab — the quick challenge, the other ways to play, and how you
// have been doing.

import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import {
  type ChallengeResultEntry,
  formatNumber,
  formatRelativeDay,
} from '@wandolo/shared';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { CountryListCard } from '@/components/cards/country-list-card';
import { CountryPickerModal } from '@/components/country-picker-modal';
import { EmptyState } from '@/components/empty-state';
import { EMPTY_STATE_PRESETS } from '@/components/empty-state-presets';
import { ListGroup } from '@/components/list-group';
import { Screen } from '@/components/screen';
import { Section } from '@/components/section';
import { SettingRow } from '@/components/setting-row';
import { Skeleton } from '@/components/skeleton';
import { StatRow } from '@/components/stat-row';
import { Body, Mono } from '@/components/typography';
import { useProgressStats } from '@/query/hooks/useProgressStats';
import { useRecentChallengeResults } from '@/query/hooks/useRecentChallengeResults';
import { usePullRefresh } from '@/hooks/usePullRefresh';

/** Recent attempts shown on the tab home; the feed itself holds more. */
const RECENT_DISPLAY_COUNT = 5;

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
    <Screen title="Challenge" refreshing={refreshing} onRefresh={onRefresh}>
      <Button label="Take a Quick Challenge" size="lg" block onPress={() => setPickerOpen(true)} />

      <ListGroup>
        <SettingRow
          kind="disclosure"
          label="Daily puzzle"
          description="Name the flag, then find it. Same for everyone"
          onPress={() => router.push('/daily')}
        />
        <SettingRow
          kind="disclosure"
          label="Flag & map trainer"
          description="Learn every country, by continent"
          onPress={() => router.push('/trainer')}
        />
        <SettingRow
          kind="disclosure"
          label="Weekly challenge"
          description="A fresh 10-question quiz every week, one attempt"
          onPress={() => router.push('/weekly-challenge')}
        />
        <SettingRow
          kind="disclosure"
          label="Practice"
          description="Pick a topic, or go back over what you missed"
          onPress={() => router.push('/practice')}
        />
      </ListGroup>

        <Section title="Your stats">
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

        <Section title="Recent results">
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

      <CountryPickerModal
        visible={pickerOpen}
        onSelect={handlePick}
        onClose={() => setPickerOpen(false)}
      />
    </Screen>
  );
}

function ResultRow({ result }: { result: ChallengeResultEntry }) {
  const { theme } = useUnistyles();
  const { country, score, totalQuestions, completedAt } = result;
  return (
    <CountryListCard
      code={country.code}
      name={country.name}
      flagUrl={country.flagUrl}
      caption={formatRelativeDay(completedAt)}
      onPress={() => router.push(`/country/${country.code}`)}
      trailingLabel={`scored ${score} of ${totalQuestions}`}
      trailing={
        <Mono
          color={
            score === totalQuestions
              ? theme.colors.feedback.success.text
              : theme.colors.content.primary
          }
        >
          {score}/{totalQuestions}
        </Mono>
      }
    />
  );
}
