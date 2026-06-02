// Country Overview tab — "Did You Know?" facts, basic info row, Why Visit.
// Pure presentation: takes a `Country` and renders.

import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import type { Country } from '@wandolo/shared';
import { FactCard } from '../cards/fact-card';
import { Body, Caption, Title2 } from '../typography';

export interface CountryOverviewProps {
  country: Country;
}

export function CountryOverview({ country }: CountryOverviewProps) {
  const { theme } = useUnistyles();
  const facts = country.facts ?? [];
  const languages = country.languages ?? [];
  const currencies = country.currencies ?? [];
  const timezones = country.timezones ?? [];

  return (
    <View style={{ gap: theme.spacing.lg }}>
      {facts.length > 0 ? (
        <View style={{ gap: theme.spacing.sm }}>
          <Title2>Did You Know?</Title2>
          {facts.map((f) => (
            <FactCard
              key={f.id}
              category={f.category}
              title={f.title}
              content={f.content}
              imageUrl={f.imageUrl}
            />
          ))}
        </View>
      ) : null}

      <View style={{ gap: theme.spacing.sm }}>
        <Title2>Basic info</Title2>
        <InfoRow
          label="Languages"
          value={languages.length > 0 ? languages.join(', ') : '—'}
        />
        <InfoRow
          label="Currency"
          value={
            currencies.length > 0
              ? currencies.map((c) => `${c.name} (${c.symbol})`).join(', ')
              : '—'
          }
        />
        <InfoRow
          label="Timezones"
          value={timezones.length > 0 ? timezones.join(', ') : '—'}
        />
      </View>

      {country.whyVisit && country.whyVisit.length > 0 ? (
        <View style={{ gap: theme.spacing.sm }}>
          <Title2>Why visit</Title2>
          <View style={{ gap: theme.spacing.xs }}>
            {country.whyVisit.map((reason) => (
              <View
                key={reason}
                style={{ flexDirection: 'row', gap: theme.spacing.sm, alignItems: 'flex-start' }}
              >
                <View
                  style={{
                    width: 6,
                    height: 6,
                    borderRadius: 3,
                    marginTop: 8,
                    backgroundColor: theme.colors.brand.primary,
                  }}
                />
                <Body style={{ flex: 1 }} color={theme.colors.content.secondary}>
                  {reason}
                </Body>
              </View>
            ))}
          </View>
        </View>
      ) : null}
    </View>
  );
}

interface InfoRowProps {
  label: string;
  value: string;
}

function InfoRow({ label, value }: InfoRowProps) {
  const { theme } = useUnistyles();
  return (
    <View>
      <Caption color={theme.colors.content.tertiary}>{label.toUpperCase()}</Caption>
      <Body>{value}</Body>
    </View>
  );
}
