// The card that rises when a country is picked on the globe.

import { router } from 'expo-router';
import { X } from 'lucide-react-native';
import { View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useUnistyles } from 'react-native-unistyles';
import { shadows } from '@wandolo/tokens';
import type { AtlasCountry } from '@/atlas/types';
import { Button } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { Caption } from '@/components/typography';
import { useAtlas } from '@/query/hooks/useAtlas';
import { CountryTitle } from './country-title';
import { PlaceChips } from './place-chips';
import { useAtlasPalette } from './use-atlas-palette';

export function CountrySheet({
  country,
  onClose,
}: {
  country: AtlasCountry;
  onClose: () => void;
}) {
  const { theme } = useUnistyles();
  const palette = useAtlasPalette();
  const { stories, describe } = useAtlas();
  const place = describe(country);
  return (
    <Animated.View entering={FadeInDown.duration(250)} exiting={FadeOutDown.duration(180)}>
      {/* The panel colour is translucent, so it sits on a solid base. */}
      <View
        style={{ backgroundColor: palette.space, borderRadius: theme.radius.card, ...shadows.lg }}
      >
        <View
          style={{
            backgroundColor: palette.panel,
            borderRadius: theme.radius.card,
            padding: theme.spacing.base,
            gap: theme.spacing.md,
          }}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ flex: 1 }}>
              <CountryTitle place={place} />
            </View>
            <IconButton
              accessibilityLabel="Close"
              icon={({ size }) => <X size={size} color={palette.textDim} />}
              onPress={onClose}
            />
          </View>
          {place.listed ? <PlaceChips code={country.code} /> : null}
          {stories.has(country.code) ? (
            <Button label="Discover" onPress={() => router.push(`/country/${country.code}`)} block />
          ) : (
            <Caption color={palette.textDim}>
              {place.listed
                ? 'Flag and location for now. Its story comes later.'
                : 'A territory, so it isn’t in the quizzes.'}
            </Caption>
          )}
          {place.listed ? (
            <Button
              label="Compare"
              variant="secondary"
              onPress={() => router.push(`/compare?a=${country.code}`)}
              block
            />
          ) : null}
        </View>
      </View>
    </Animated.View>
  );
}
