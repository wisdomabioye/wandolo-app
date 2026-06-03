// Profile / Settings screen. Per D-14 + D-15 + F-13.
//
// Stats panel (I-05) at the top, theme override, account actions (edit
// display name via PATCH /users/me, delete account via DELETE /users/me),
// about / sign-out.

import { router } from 'expo-router';
import { useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { useQueryClient } from '@tanstack/react-query';
import { BRAND } from '@wandolo/config';
import { formatNumber } from '@wandolo/shared';
import { Card } from '@/components/card';
import { ConfirmModal } from '@/components/confirm-modal';
import { EditProfileModal } from '@/components/edit-profile-modal';
import { SettingRow } from '@/components/setting-row';
import { Skeleton } from '@/components/skeleton';
import { StatRow } from '@/components/stat-row';
import { Body, Caption, Title2, Overline } from '@/components/typography';
import { signOut } from '@/auth/signOut';
import {
  resolveAccountMode,
  resolveProfileSubtitle,
} from '@/components/profile-account-mode';
import { ApiError } from '@/auth/api';
import {
  useDeleteAccount,
  useProgressStats,
  useUpdateProfile,
} from '@/query/hooks/useProgressStats';
import { useAuthStore } from '@/stores/auth';
import { useSignInPromptStore } from '@/stores/signInPrompt';
import { usePullRefresh } from '@/hooks/usePullRefresh';
import { Button } from '@/components/button';

export default function ProfileScreen() {
  const { theme } = useUnistyles();
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const setUser = useAuthStore((s) => s.setUser);
  const isAnonymous = useAuthStore((s) => s.isAnonymous);
  // Single source for which account affordances render. `none` (null user,
  // e.g. the transient sign-out hand-off) shows neither signed-in nor anon
  // actions and never the "Signed in" label.
  const accountMode = resolveAccountMode(user, isAnonymous);

  // Only fetch stats for authenticated users — anonymous accounts have a
  // user row + token too, so the query still works for them.
  const stats = useProgressStats(Boolean(user));
  const updateProfile = useUpdateProfile();
  const deleteAccount = useDeleteAccount();
  const { refreshing, onRefresh } = usePullRefresh(stats.refetch);

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  function handleSaveDisplayName(displayName: string): void {
    setEditError(null);
    updateProfile.mutate(
      { displayName },
      {
        onSuccess: (data) => {
          setUser(data.user, data.user.authProvider === 'anonymous');
          setEditOpen(false);
        },
        onError: (err) => {
          setEditError(err instanceof ApiError ? err.message : 'Could not save.');
        },
      },
    );
  }

  async function handleSignOut(): Promise<void> {
    // signOut() re-bootstraps a fresh anonymous session; leave the account
    // area and land on the Explore (home) tab as the new anonymous explorer.
    await signOut();
    router.replace('/(tabs)');
  }

  function handleConfirmDelete(): void {
    setDeleteError(null);
    deleteAccount.mutate(undefined, {
      onSuccess: async () => {
        // signOut() also re-establishes a fresh anonymous session. Drop every
        // query cached for the deleted identity, then leave for home.
        await signOut();
        qc.clear();
        router.replace('/(tabs)');
      },
      onError: (err) => {
        const msg = err instanceof ApiError ? err.message : 'Could not delete account.';
        setDeleteError(msg);
      },
    });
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
          <Body color={theme.colors.content.secondary}>
            {resolveProfileSubtitle(user, isAnonymous)}
          </Body>
        </View>

        {/* ── Anonymous-only: Save Your Progress CTA ─────────────────────
            User-initiated entry point for the upgrade flow. Opens the
            global SignInPromptModal via `openPrompt` (bypasses cooldown). */}
        {accountMode === 'anonymous' ? <SaveProgressCard /> : null}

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
              label="Leaderboard"
              description="The all-time global ranking"
              onPress={() => router.push('/leaderboard')}
            />
            <View style={{ borderTopWidth: 1, borderTopColor: theme.colors.border.divider }}>
              <SettingRow
                kind="disclosure"
                label="League"
                description="Your division this week — promote or relegate"
                onPress={() => router.push('/leagues')}
              />
            </View>
            <View style={{ borderTopWidth: 1, borderTopColor: theme.colors.border.divider }}>
              <SettingRow
                kind="disclosure"
                label="Weekly challenge"
                description="One rotating quiz a week — earn league XP"
                onPress={() => router.push('/weekly-challenge')}
              />
            </View>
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
            <View style={{ borderTopWidth: 1, borderTopColor: theme.colors.border.divider }}>
              <SettingRow
                kind="disclosure"
                label="Friends"
                description="Add explorers by @username"
                onPress={() => router.push('/friends')}
              />
            </View>
          </Card>
        </Section>

        <Section title="ACCOUNT">
          <Card padding="none">
            <SettingRow
              kind="action"
              label="Edit display name"
              description={user?.displayName ?? 'No display name set'}
              onPress={() => setEditOpen(true)}
            />
            {/* Sign out only renders for a real (signed-in) account. Hidden
                for anonymous users (no real session to leave; signing out
                would just swap one anon identity for another) and for the
                transient `none` state during the sign-out hand-off. */}
            {accountMode === 'signed-in' ? (
              <View style={{ borderTopWidth: 1, borderTopColor: theme.colors.border.divider }}>
                <SettingRow
                  kind="action"
                  label="Sign out"
                  onPress={() => {
                    void handleSignOut();
                  }}
                />
              </View>
            ) : null}
            {/* Delete only renders for a real (signed-in) account. Hidden for
                anonymous users — DELETE /users/me is rate-limited to anon: 0
                by design (deleting an anon row is meaningless; uninstall does
                the same), so showing it would surface a misleading 429 — and
                for the transient `none` state. */}
            {accountMode === 'signed-in' ? (
              <View style={{ borderTopWidth: 1, borderTopColor: theme.colors.border.divider }}>
                <SettingRow
                  kind="action"
                  label="Delete account"
                  destructive
                  description="Erases your data. Sign in again first if prompted."
                  onPress={() => {
                    setDeleteError(null);
                    setDeleteOpen(true);
                  }}
                />
              </View>
            ) : null}
          </Card>
        </Section>

        <Section title="ABOUT">
          <Card padding="none">
            <SettingRow kind="disclosure" label="Version" value="1.0.0" onPress={() => {}} />
            <View style={{ borderTopWidth: 1, borderTopColor: theme.colors.border.divider }}>
              <SettingRow
                kind="disclosure"
                label="Privacy"
                onPress={() => {
                  /* Web link to wandolo.com/privacy — wired with N-06. */
                }}
              />
            </View>
            <View style={{ borderTopWidth: 1, borderTopColor: theme.colors.border.divider }}>
              <SettingRow
                kind="disclosure"
                label="Terms"
                onPress={() => {
                  /* Web link to wandolo.com/terms — wired with N-06. */
                }}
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

      <EditProfileModal
        visible={editOpen}
        initialDisplayName={user?.displayName ?? ''}
        loading={updateProfile.isPending}
        error={editError}
        onSubmit={handleSaveDisplayName}
        onCancel={() => {
          setEditOpen(false);
          setEditError(null);
        }}
      />

      <ConfirmModal
        visible={deleteOpen}
        title="Delete your account?"
        description={
          deleteError ??
          'This permanently erases your progress, challenges, and journal. Cannot be undone.'
        }
        confirmLabel="Delete forever"
        cancelLabel="Keep account"
        destructive
        loading={deleteAccount.isPending}
        onConfirm={handleConfirmDelete}
        onCancel={() => {
          setDeleteOpen(false);
          setDeleteError(null);
        }}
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

/** Persistent "Save your progress" CTA for anonymous users. Triggers the
 *  same `<SignInPromptModal>` (`stores/signInPrompt.ts`) used by ambient
 *  prompts, so copy and flow stay consistent. Uses the generic
 *  `save-progress` trigger — NOT `after-3-explorations`, whose copy claims
 *  "explored 3 countries" and is wrong for a manual tap at any count. */
function SaveProgressCard() {
  const { theme } = useUnistyles();
  const openPrompt = useSignInPromptStore((s) => s.openPrompt);
  return (
    <Card padding="base" elevation="raised" style={{ gap: theme.spacing.sm }}>
      <Title2>Save your progress</Title2>
      <Body color={theme.colors.content.secondary}>
        Sign in with Google or Apple to sync your XP, streaks, and journal
        across devices — your current journey is preserved.
      </Body>
      {/* Button default `alignSelf: 'flex-start'` is exactly what we want
          here — sits left-aligned inside the Card; no override needed. */}
      <Button label="Sign in to save" onPress={() => openPrompt('save-progress')} />
    </Card>
  );
}
