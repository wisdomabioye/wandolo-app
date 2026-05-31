// AchievementCard — used in the trophy case + achievement-unlocked toast.
// Icon + title + locked-or-XP badge.

import { Image } from 'expo-image';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import type { AchievementTier } from '@wandolo/shared';
import { Card } from '../card';
import { Title3, Caption } from '../typography';

export interface AchievementCardProps {
  title: string;
  description: string;
  tier: AchievementTier;
  /** Icon URL — R2-hosted. Falls back to brand-primary placeholder if absent. */
  iconUrl?: string | null;
  /** Unlocked state: defined when user has it; undefined = locked. */
  unlocked?: { xpReward: number; unlockedAt: Date };
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const ICON_SIZE = 56;

const TIER_BORDER: Record<AchievementTier, string> = {
  bronze: '#A06A39',
  silver: '#9DA3B0',
  gold: '#D8A642',
  platinum: '#B8D2D9',
  diamond: '#7FB3F0',
};

export function AchievementCard({
  title,
  description,
  tier,
  iconUrl,
  unlocked,
  onPress,
  style,
  testID,
}: AchievementCardProps) {
  const { theme } = useUnistyles();
  const c = theme.colors;
  const isLocked = !unlocked;

  return (
    <Card
      padding="base"
      onPress={onPress}
      accessibilityLabel={`${title}, ${tier} tier${isLocked ? ', locked' : ', unlocked'}`}
      style={style}
      testID={testID}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
        <View
          style={{
            width: ICON_SIZE,
            height: ICON_SIZE,
            borderRadius: theme.radius.lg,
            backgroundColor: isLocked ? c.control.disabledBackground : c.brand.primarySurface,
            borderWidth: 2,
            borderColor: isLocked ? c.border.subtle : TIER_BORDER[tier],
            alignItems: 'center',
            justifyContent: 'center',
            opacity: isLocked ? 0.5 : 1,
          }}
        >
          {iconUrl ? (
            <Image
              source={{ uri: iconUrl }}
              style={{ width: ICON_SIZE - 16, height: ICON_SIZE - 16 }}
              contentFit="contain"
              accessibilityIgnoresInvertColors
            />
          ) : (
            <View
              style={{
                width: 12,
                height: 12,
                backgroundColor: c.brand.primary,
                borderRadius: theme.radius.sm,
              }}
            />
          )}
        </View>
        <View style={{ flex: 1, gap: 2 }}>
          <Title3 color={isLocked ? c.content.tertiary : c.content.primary}>{title}</Title3>
          <Caption color={c.content.secondary}>{description}</Caption>
        </View>
        {!isLocked ? (
          <Caption color={c.brand.primary}>+{unlocked.xpReward} XP</Caption>
        ) : null}
      </View>
    </Card>
  );
}
