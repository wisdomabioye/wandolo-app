// Flag, name and continent: how a country is introduced everywhere.

import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Caption, Title2 } from '@/components/typography';
import type { Place } from '@/atlas/places';
import { Flag } from '@/components/flag';
import { useAtlasPalette } from './use-atlas-palette';

export function CountryTitle({ place }: { place: Place }) {
  const { theme } = useUnistyles();
  const palette = useAtlasPalette();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.base }}>
      <Flag code={place.code} url={place.flagUrl} width={72} />
      <View style={{ flex: 1 }}>
        <Title2 color={palette.text}>{place.name}</Title2>
        <Caption color={palette.textDim}>
          {place.listed ? place.continent : `Territory · ${place.continent}`}
        </Caption>
      </View>
    </View>
  );
}
