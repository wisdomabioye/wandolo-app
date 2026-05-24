// Profile / Settings screen. Per D-14 + `04-DESIGN-BRIEF §7 Profile`.
// Account info + theme override + about. Delete-account + data export
// land alongside F-13 / Q-06. Stats panel lands in I-05.

import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { BRAND } from '@roamer/config';
import { Card } from '@/components/card';
import { SettingRow } from '@/components/setting-row';
import { Caption, Title2, Body, Overline } from '@/components/typography';
import { signOut } from '@/auth/signOut';
import { useAuthStore } from '@/stores/auth';
import { useUiStore, type ThemeMode } from '@/stores/ui';

const THEME_OPTIONS: readonly { value: ThemeMode; label: string }[] = [
  { value: 'system', label: 'System' },
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
];

export default function ProfileScreen() {
  const { theme } = useUnistyles();
  const user = useAuthStore((s) => s.user);
  const isAnonymous = useAuthStore((s) => s.isAnonymous);
  const themeMode = useUiStore((s) => s.themeMode);
  const setThemeMode = useUiStore((s) => s.setThemeMode);

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.colors.surface.background }}
      edges={['top', 'left', 'right']}
    >
      <ScrollView contentContainerStyle={{ padding: theme.spacing.lg, gap: theme.spacing.lg }}>
        <View style={{ gap: theme.spacing.sm }}>
          <Title2>Profile</Title2>
          <Body color={theme.colors.content.secondary}>
            {user?.displayName ?? user?.email ?? (isAnonymous ? 'Anonymous explorer' : 'Signed in')}
          </Body>
        </View>

        <Section title="APPEARANCE">
          <Card padding="none">
            {THEME_OPTIONS.map((opt, i) => (
              <View
                key={opt.value}
                style={
                  i < THEME_OPTIONS.length - 1
                    ? { borderBottomWidth: 1, borderBottomColor: theme.colors.border.divider }
                    : undefined
                }
              >
                <SettingRow
                  kind="action"
                  label={opt.label}
                  description={themeMode === opt.value ? 'Selected' : undefined}
                  onPress={() => setThemeMode(opt.value)}
                />
              </View>
            ))}
          </Card>
        </Section>

        <Section title="ACCOUNT">
          <Card padding="none">
            {isAnonymous ? (
              <SettingRow
                kind="action"
                label="Sign in to save progress"
                description="Link a Google or Apple account so a lost phone doesn't lose your journey."
                onPress={() => {
                  /* Surface the sign-in modal — handler wired by D-10 caller. */
                }}
              />
            ) : null}
            <View
              style={{
                borderTopWidth: isAnonymous ? 1 : 0,
                borderTopColor: theme.colors.border.divider,
              }}
            >
              <SettingRow
                kind="action"
                label="Sign out"
                onPress={() => {
                  void signOut();
                }}
              />
            </View>
            <View
              style={{ borderTopWidth: 1, borderTopColor: theme.colors.border.divider }}
            >
              <SettingRow
                kind="action"
                label="Delete account"
                destructive
                description="Coming in F-13 (right-to-be-forgotten flow)."
                onPress={() => {
                  /* DELETE /users/me lands in F-13. */
                }}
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
                label="Privacy"
                onPress={() => {
                  /* Web link to roamer.app/privacy — wired with N-06. */
                }}
              />
            </View>
            <View style={{ borderTopWidth: 1, borderTopColor: theme.colors.border.divider }}>
              <SettingRow
                kind="disclosure"
                label="Terms"
                onPress={() => {
                  /* Web link to roamer.app/terms — wired with N-06. */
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
