// The top of a country page: where the country is, close up or within its
// continent, and its flag.

import { useMemo, useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { router } from 'expo-router';
import { useUnistyles } from 'react-native-unistyles';
import { viewOfCountry } from '@/atlas/camera';
import { continentView } from '@/atlas/continents';
import type { Place } from '@/atlas/places';
import { loadWorld } from '@/atlas/world';
import { Button } from '@/components/button';
import { Chip } from '@/components/chip';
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
  const [wide, setWide] = useState(false);
  const focus = useMemo(
    () => country && ((wide && continentView(country.continent)) || viewOfCountry(country)),
    [country, wide],
  );
  const marks = useMemo(() => ({ [code]: 'selected' as const }), [code]);
  if (!country) return null;
  const place: Place = { code, name, continent: country.continent, flagUrl, listed: true };

  return (
    <View style={{ backgroundColor: palette.space }}>
      <AtlasGlobe width={width} height={HEIGHT} marks={marks} focus={focus} inScroll />
      <View style={{ padding: theme.spacing.base, gap: theme.spacing.md }}>
        <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
          <Chip label="Close up" selected={!wide} onPress={() => setWide(false)} />
          <Chip label={`In ${country.continent}`} selected={wide} onPress={() => setWide(true)} />
        </View>
        <CountryTitle place={place} />
        <Button
          label={`All of ${country.continent}`}
          variant="secondary"
          onPress={() => router.push(`/continent/${country.continent}`)}
          block
        />
      </View>
    </View>
  );
}
