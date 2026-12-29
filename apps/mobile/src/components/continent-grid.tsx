// The six continents, two to a row.

import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { TOUCHABLE_CONTINENTS, type TouchableContinent } from '@wandolo/shared';
import { ContinentTile } from './continent-tile';

export function ContinentGrid({
  subtitleOf,
  onPress,
}: {
  subtitleOf: (continent: TouchableContinent) => string;
  onPress: (continent: TouchableContinent) => void;
}) {
  const { theme } = useUnistyles();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
      {TOUCHABLE_CONTINENTS.map((c) => (
        <View key={c} style={{ width: '48%', flexGrow: 1 }}>
          <ContinentTile continent={c} subtitle={subtitleOf(c)} onPress={() => onPress(c)} />
        </View>
      ))}
    </View>
  );
}
