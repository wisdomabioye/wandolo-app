// Profile — stats, links, progress backup and about.

import { router } from 'expo-router';
import { useState } from 'react';
import { Linking, RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { BRAND } from '@wandolo/config';
import { emptyProgress, formatNumber, type ProgressState } from '@wandolo/shared';
import { Card } from '@/components/card';
import { ConfirmModal } from '@/components/confirm-modal';
import { SettingRow } from '@/components/setting-row';
import { Skeleton } from '@/components/skeleton';
import { StatRow } from '@/components/stat-row';
import { Body, Caption, Title2, Overline } from '@/components/typography';
import { useProgressStats } from '@/query/hooks/useProgressStats';
import { pickBackup, shareBackup } from '@/progress/backup';
import { useProgressStore } from '@/progress/store';
import { useToastStore } from '@/stores/toast';
import { usePullRefresh } from '@/hooks/usePullRefresh';

export default function ProfileScreen() {
  const { theme } = useUnistyles();
  const stats = useProgressStats();
  const replaceProgress = useProgressStore((s) => s.replace);
  const push = useToastStore((s) => s.push);
  const { refreshing, onRefresh } = usePullRefresh(stats.refetch);

  /** A replacement waiting for the player to confirm it. */
  const [pending, setPending] = useState<{ kind: 'import' | 'reset'; progress: ProgressState } | null>(
    null,
  );

  async function handleExport(): Promise<void> {
    try {
      await shareBackup();
    } catch {
      push({ message: "Couldn't export your progress.", tone: 'info' });
    }
  }

  async function handleImport(): Promise<void> {
    try {
      const picked = await pickBackup();
      if (picked.status === 'ok') setPending({ kind: 'import', progress: picked.progress });
      if (picked.status === 'invalid') {
        push({ message: "That file isn't a Wandolo backup.", tone: 'info' });
      }
    } catch {
      push({ message: "Couldn't read that file.", tone: 'info' });
    }
  }

  function confirmReplace(): void {
    if (!pending) return;
    replaceProgress(pending.progress);
    push({
      message: pending.kind === 'import' ? 'Progress imported.' : 'Progress erased.',
      tone: 'info',
    });
    setPending(null);
  }

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.colors.surface.background }}
      edges={['top', 'left', 'right']}
    >
      <ScrollView
        contentContainerStyle={{ padding: theme.spacing.lg, gap: theme.spacing.lg }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <View style={{ gap: theme.spacing.sm }}>
          <Title2>Profile</Title2>
          <Body color={theme.colors.content.secondary}>Your journey so far.</Body>
        </View>

        {/* ── Stats (I-05) ───────────────────────────────────────────── */}
        <Section title="JOURNEY">
          {stats.isLoading ? (
            <Skeleton width="100%" height={120} borderRadius={theme.radius.card} />
          ) : stats.isError || !stats.data ? (
            <Card padding="base">
              <Body color={theme.colors.content.tertiary}>
                Couldn&apos;t load your stats. Pull to refresh or try again later.
              </Body>
            </Card>
          ) : (
            <Card padding="base" style={{ gap: theme.spacing.base }}>
              {/* I-12 — streak chip pinned at the top so the user sees their
                  streak the moment they land on Profile. Flame emoji gives
                  it visual weight without pulling in a new icon set. */}
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  alignSelf: 'flex-start',
                  gap: theme.spacing.xs,
                  paddingHorizontal: theme.spacing.sm,
                  paddingVertical: theme.spacing.xs,
                  borderRadius: theme.radius.pill,
                  backgroundColor: theme.colors.feedback.warning.surface,
                }}
              >
                <Body color={theme.colors.feedback.warning.base}>
                  🔥 {stats.data.streakDays}-day streak
                </Body>
              </View>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  gap: theme.spacing.sm,
                }}
              >
                <StatRow label="Level" value={String(stats.data.level)} />
                <StatRow label="XP" value={formatNumber(stats.data.xpTotal)} />
                <StatRow
                  label="Streak"
                  value={`${stats.data.streakDays}d`}
                />
              </View>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'flex-start',
                  gap: theme.spacing.sm,
                }}
              >
                <StatRow
                  label="Countries"
                  value={String(stats.data.countriesExplored)}
                />
                <StatRow
                  label="Challenges"
                  value={String(stats.data.challengesCompleted)}
                />
                <StatRow
                  label="Perfect"
                  value={String(stats.data.perfectScoresCount)}
                />
              </View>
              {stats.data.xpToNextLevel > 0 ? (
                <Caption color={theme.colors.content.tertiary}>
                  {formatNumber(stats.data.xpToNextLevel)} XP to level {stats.data.level + 1}
                </Caption>
              ) : (
                <Caption color={theme.colors.content.tertiary}>
                  Max level reached.
                </Caption>
              )}
            </Card>
          )}
        </Section>

        <Section title="EXPLORE">
          <Card padding="none">
            <SettingRow
              kind="disclosure"
              label="Weekly challenge"
              description="One rotating quiz a week"
              onPress={() => router.push('/weekly-challenge')}
            />
            <View style={{ borderTopWidth: 1, borderTopColor: theme.colors.border.divider }}>
              <SettingRow
                kind="disclosure"
                label="Learning paths"
                description="Curated country tours"
                onPress={() => router.push('/paths')}
              />
            </View>
            <View style={{ borderTopWidth: 1, borderTopColor: theme.colors.border.divider }}>
              <SettingRow
                kind="disclosure"
                label="Achievements"
                description="Badges + bonus XP"
                onPress={() => router.push('/achievements')}
              />
            </View>
          </Card>
        </Section>

        <Section title="YOUR DATA">
          <Card padding="none">
            <SettingRow
              kind="action"
              label="Export progress"
              description="Save a backup file of your journey"
              onPress={() => void handleExport()}
            />
            <View style={{ borderTopWidth: 1, borderTopColor: theme.colors.border.divider }}>
              <SettingRow
                kind="action"
                label="Import progress"
                description="Restore from a backup file"
                onPress={() => void handleImport()}
              />
            </View>
            <View style={{ borderTopWidth: 1, borderTopColor: theme.colors.border.divider }}>
              <SettingRow
                kind="action"
                label="Erase progress"
                destructive
                description="Start over on this phone"
                onPress={() => setPending({ kind: 'reset', progress: emptyProgress() })}
              />
            </View>
          </Card>
        </Section>

        <Section title="ABOUT">
          <Card padding="none">
            <SettingRow kind="disclosure" label="Version" value="1.0.0" onPress={() => {}} />
            <View style={{ borderTopWidth: 1, borderTopColor: theme.colors.border.divider }}>
              <SettingRow
                kind="disclosure"
                label="Image credits"
                onPress={() => router.push('/credits')}
              />
            </View>
            <View style={{ borderTopWidth: 1, borderTopColor: theme.colors.border.divider }}>
              <SettingRow
                kind="disclosure"
                label="Privacy"
                onPress={() => void Linking.openURL(`${BRAND.siteUrl}/privacy/`)}
              />
            </View>
            <View style={{ borderTopWidth: 1, borderTopColor: theme.colors.border.divider }}>
              <SettingRow
                kind="disclosure"
                label="Terms"
                onPress={() => void Linking.openURL(`${BRAND.siteUrl}/terms/`)}
              />
            </View>
          </Card>
          <Caption
            color={theme.colors.content.tertiary}
            style={{ textAlign: 'center', paddingTop: theme.spacing.sm }}
          >
            {BRAND.appName} · {BRAND.supportEmail}
          </Caption>
        </Section>
      </ScrollView>

      <ConfirmModal
        visible={pending !== null}
        title={pending?.kind === 'import' ? 'Replace your progress?' : 'Erase your progress?'}
        description={
          pending?.kind === 'import'
            ? 'The progress on this phone will be replaced by the backup. Cannot be undone.'
            : 'This erases XP, challenges and journal from this phone. Cannot be undone.'
        }
        confirmLabel={pending?.kind === 'import' ? 'Replace' : 'Erase'}
        cancelLabel="Cancel"
        destructive
        onConfirm={confirmReplace}
        onCancel={() => setPending(null)}
      />
    </SafeAreaView>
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

