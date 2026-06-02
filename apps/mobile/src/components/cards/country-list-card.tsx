// CountryListCard — used by Explore lists, Journal, Learning Path detail.
// Compact horizontal layout: flag, name, continent/status, optional badge.

import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import type { Continent } from '@wandolo/shared';
import { AppImage as Image } from '../app-image';
import { Card } from '../card';
import { Title3, Caption } from '../typography';

/** Status pill shown on the right side of the card. */
export type CountryStatus = 'completed' | 'in-progress' | 'locked' | 'not-started';

export interface CountryListCardProps {
  countryName: string;
  continent: Continent;
  flagUrl: string;
  /** Status pill — defaults to no pill if omitted. */
  status?: CountryStatus;
  /** Numeric badge (e.g., XP earned) shown to the right. */
  badge?: string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const FLAG_SIZE = 40;

export function CountryListCard({
  countryName,
  continent,
  flagUrl,
  status,
  badge,
  onPress,
  style,
  testID,
}: CountryListCardProps) {
  const { theme } = useUnistyles();
  return (
    <Card
      padding="base"
      onPress={onPress}
      accessibilityLabel={`${countryName}, ${continent}${status ? `, ${status}` : ''}`}
      style={style}
      testID={testID}
    >
      <View
        style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}
      >
        <Image
          source={{ uri: flagUrl }}
          style={{
            width: FLAG_SIZE,
            height: FLAG_SIZE,
            borderRadius: theme.radius.sm,
          }}
          contentFit="cover"
          accessibilityIgnoresInvertColors
        />
        <View style={{ flex: 1, gap: 2 }}>
          <Title3 numberOfLines={1}>{countryName}</Title3>
          <Caption color={theme.colors.content.tertiary}>{continent}</Caption>
        </View>
        {status ? <StatusPill status={status} /> : null}
        {badge ? <Caption color={theme.colors.brand.primary}>{badge}</Caption> : null}
      </View>
    </Card>
  );
}

const STATUS_LABEL: Record<CountryStatus, string> = {
  completed: 'Completed',
  'in-progress': 'Exploring',
  locked: 'Locked',
  'not-started': '',
};

function StatusPill({ status }: { status: CountryStatus }) {
  const { theme } = useUnistyles();
  if (status === 'not-started') return null;
  const c = theme.colors;
  const palette =
    status === 'completed'
      ? { bg: c.feedback.success.surface, fg: c.feedback.success.text }
      : status === 'in-progress'
        ? { bg: c.control.selectedBackground, fg: c.brand.primary }
        : { bg: c.control.disabledBackground, fg: c.content.tertiary };
  return (
    <View
      style={{
        paddingHorizontal: theme.spacing.sm,
        paddingVertical: 2,
        borderRadius: theme.radius.xl,
        backgroundColor: palette.bg,
      }}
    >
      <Caption color={palette.fg}>{STATUS_LABEL[status]}</Caption>
    </View>
  );
}
