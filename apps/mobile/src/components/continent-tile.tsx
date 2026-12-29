// A continent in the colour it has on the globe.

import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import type { TouchableContinent } from '@wandolo/shared';
import { useAtlasPalette } from './atlas/use-atlas-palette';
import { Card } from './card';
import { Caption, Title3 } from './typography';

export function ContinentTile({
  continent,
  subtitle,
  onPress,
}: {
  continent: TouchableContinent;
  subtitle: string;
  onPress: () => void;
}) {
  const { theme } = useUnistyles();
  const color = useAtlasPalette().land[continent].seen;
  return (
    <Card
      padding="base"
      onPress={onPress}
      accessibilityLabel={`${continent}, ${subtitle}`}
      // A wash of the continent's colour, and a solid bar of it.
      style={{ backgroundColor: `${color}26`, gap: theme.spacing.md }}
    >
      <View style={{ width: 32, height: 6, borderRadius: 3, backgroundColor: color }} />
      <View>
        <Title3 numberOfLines={1}>{continent}</Title3>
        <Caption color={theme.colors.content.secondary}>{subtitle}</Caption>
      </View>
    </Card>
  );
}
