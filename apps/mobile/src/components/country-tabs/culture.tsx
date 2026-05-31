// Country Culture tab — cuisine, music, traditions, landmarks, etiquette tip.

import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import type { Country } from '@wandolo/shared';
import { CultureCard } from '../cards/culture-card';
import { Card } from '../card';
import { Body, SerifMd, Title2, Title3 } from '../typography';

export interface CountryCultureProps {
  country: Country;
}

export function CountryCulture({ country }: CountryCultureProps) {
  const { theme } = useUnistyles();
  const culture = country.culture;
  if (!culture) {
    return (
      <View>
        <Body color={theme.colors.content.tertiary}>
          Culture content is being curated for this country.
        </Body>
      </View>
    );
  }

  return (
    <View style={{ gap: theme.spacing.lg }}>
      {culture.cuisine.length > 0 ? (
        <View style={{ gap: theme.spacing.sm }}>
          <Title2>Cuisine</Title2>
          {culture.cuisine.map((dish) => (
            <CultureCard key={dish} name={dish} />
          ))}
        </View>
      ) : null}

      {culture.music.length > 0 ? (
        <View style={{ gap: theme.spacing.xs }}>
          <Title2>Music</Title2>
          <Body color={theme.colors.content.secondary}>{culture.music.join(', ')}</Body>
        </View>
      ) : null}

      {culture.traditions.length > 0 ? (
        <View style={{ gap: theme.spacing.sm }}>
          <Title2>Traditions</Title2>
          {culture.traditions.map((t) => (
            <SerifMd key={t}>• {t}</SerifMd>
          ))}
        </View>
      ) : null}

      {culture.landmarks.length > 0 ? (
        <View style={{ gap: theme.spacing.sm }}>
          <Title2>Landmarks</Title2>
          {culture.landmarks.map((l) => (
            <CultureCard
              key={l.name}
              name={l.name}
              description={l.description}
              imageUrl={l.imageUrl}
            />
          ))}
        </View>
      ) : null}

      {country.etiquetteTip ? (
        <Card padding="base">
          <Title3>Etiquette tip</Title3>
          <Body color={theme.colors.content.secondary} style={{ marginTop: theme.spacing.xs }}>
            {country.etiquetteTip}
          </Body>
        </Card>
      ) : null}
    </View>
  );
}
