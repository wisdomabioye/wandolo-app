// Flag, name and continent: how a country is introduced everywhere.

import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Caption, Title2 } from '@/components/typography';
import type { AtlasCountry } from '@/atlas/types';
import { Flag } from './flag';
import { useAtlasPalette } from './use-atlas-palette';

export function CountryTitle({
  country,
  name = country.name,
  flagUrl,
}: {
  country: AtlasCountry;
  /** The content's name, where it differs from the map's. */
  name?: string;
  flagUrl?: string | null;
}) {
  const { theme } = useUnistyles();
  const palette = useAtlasPalette();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.base }}>
      <Flag code={country.code} url={flagUrl} width={72} />
      <View style={{ flex: 1 }}>
        <Title2 color={palette.text}>{name}</Title2>
        <Caption color={palette.textDim}>{country.continent}</Caption>
      </View>
    </View>
  );
}
