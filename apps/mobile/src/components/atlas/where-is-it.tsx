// The top of a country page: where the country is, and its flag.

import { useMemo } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { viewOfCountry } from '@/atlas/camera';
import type { Place } from '@/atlas/places';
import { loadWorld } from '@/atlas/world';
import { AtlasGlobe } from './atlas-globe';
import { CountryTitle } from './country-title';
import { useAtlasPalette } from './use-atlas-palette';

const HEIGHT = 320;

export function WhereIsIt({
  code,
  name,
  flagUrl,
}: {
  code: string;
  name: string;
  flagUrl: string | null;
}) {
  const { theme } = useUnistyles();
  const palette = useAtlasPalette();
  const { width } = useWindowDimensions();
  const country = loadWorld().countries.get(code);
  const focus = useMemo(() => country && viewOfCountry(country), [country]);
  const marks = useMemo(() => ({ [code]: 'selected' as const }), [code]);
  if (!country) return null;
  const place: Place = { code, name, continent: country.continent, flagUrl, listed: true };

  return (
    <View style={{ backgroundColor: palette.space }}>
      <AtlasGlobe width={width} height={HEIGHT} marks={marks} focus={focus} inScroll />
      <View style={{ padding: theme.spacing.base }}>
        <CountryTitle place={place} />
      </View>
    </View>
  );
}
