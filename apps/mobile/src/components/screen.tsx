// The frame of a tab screen: safe area, scrolling, pull to refresh and the
// large title.

import { RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { Body, Title1 } from './typography';

export function ScreenHeader({
  title,
  subtitle,
  action,
}: {
  title: string;
  subtitle?: string;
  /** Sits level with the title. */
  action?: React.ReactNode;
}) {
  const { theme } = useUnistyles();
  return (
    <View style={{ gap: theme.spacing.xs }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Title1>{title}</Title1>
        {action}
      </View>
      {subtitle ? <Body color={theme.colors.content.secondary}>{subtitle}</Body> : null}
    </View>
  );
}

export function Screen({
  children,
  refreshing,
  onRefresh,
  ...header
}: React.ComponentProps<typeof ScreenHeader> & {
  children: React.ReactNode;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const { theme } = useUnistyles();
  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.colors.surface.background }}
      edges={['top', 'left', 'right']}
    >
      <ScrollView
        contentContainerStyle={{ padding: theme.spacing.lg, gap: theme.spacing.lg }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <ScreenHeader {...header} />
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}
