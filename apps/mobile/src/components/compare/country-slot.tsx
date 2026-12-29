// One of the two countries being compared; tap to change it.

import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import type { AtlasEntry } from '@wandolo/shared';
import { formatArea } from '@/atlas/compare';
import { Card } from '@/components/card';
import { Flag } from '@/components/flag';
import { Caption, Title3 } from '@/components/typography';

export function CountrySlot({
  entry,
  colour,
  onPress,
}: {
  entry: AtlasEntry | null;
  /** How this country is drawn on the map and the outlines. */
  colour: string;
  onPress: () => void;
}) {
  const { theme } = useUnistyles();
  return (
    <View style={{ flex: 1 }}>
      <Card
        padding="base"
        onPress={onPress}
        accessibilityLabel={entry ? `${entry.name}, change` : 'Choose a country'}
      >
        <View style={{ alignItems: 'center', gap: theme.spacing.xs }}>
          <View style={{ width: 32, height: 4, borderRadius: 2, backgroundColor: colour }} />
          {entry ? (
            <>
              <Flag code={entry.code} url={entry.flagUrl} width={96} />
              <Title3 numberOfLines={2} style={{ textAlign: 'center' }}>
                {entry.name}
              </Title3>
              <Caption color={theme.colors.content.tertiary}>{entry.continent}</Caption>
              {entry.areaKm2 ? (
                <Caption color={theme.colors.content.tertiary}>{formatArea(entry.areaKm2)}</Caption>
              ) : null}
            </>
          ) : (
            <Caption color={theme.colors.content.tertiary}>Choose a country</Caption>
          )}
        </View>
      </Card>
    </View>
  );
}
