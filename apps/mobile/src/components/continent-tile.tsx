// ContinentTile — square card with continent name + icon. Tap routes into
// the continent-filtered country list. Antarctica is rendered disabled per
// `05-FEATURES-V1 §F3` (no V1 content).

import type { LucideIcon } from 'lucide-react-native';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import type { Continent } from '@wandolo/shared';
import { Card } from './card';
import { Title3, Caption } from './typography';

export interface ContinentTileProps {
  continent: Continent;
  Icon: LucideIcon;
  /** Optional subtitle: "N countries", "N explored". */
  subtitle?: string;
  disabled?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const ICON_SIZE = 36;

export function ContinentTile({
  continent,
  Icon,
  subtitle,
  disabled = false,
  onPress,
  style,
  testID,
}: ContinentTileProps) {
  const { theme } = useUnistyles();
  const iconColor = disabled ? theme.colors.content.tertiary : theme.colors.brand.primary;
  return (
    <Card
      padding="base"
      onPress={disabled ? undefined : onPress}
      accessibilityLabel={`${continent}${disabled ? ', not yet available' : ''}`}
      style={[
        { opacity: disabled ? 0.55 : 1, aspectRatio: 1, justifyContent: 'space-between' },
        style,
      ]}
      testID={testID}
    >
      <View style={{ alignSelf: 'flex-start' }}>
        <Icon size={ICON_SIZE} color={iconColor} strokeWidth={1.5} />
      </View>
      <View>
        <Title3 numberOfLines={1}>{continent}</Title3>
        {subtitle ? (
          <Caption color={theme.colors.content.tertiary}>{subtitle}</Caption>
        ) : null}
      </View>
    </Card>
  );
}
