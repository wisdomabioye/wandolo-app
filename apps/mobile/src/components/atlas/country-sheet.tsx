// The card that rises when a country is picked on the globe.

import { X } from 'lucide-react-native';
import { View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useUnistyles } from 'react-native-unistyles';
import type { Place } from '@/atlas/places';
import { Button } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { Caption } from '@/components/typography';
import { CountryTitle } from './country-title';
import { useAtlasPalette } from './use-atlas-palette';

export function CountrySheet({
  place,
  onOpen,
  onClose,
}: {
  place: Place;
  /** Absent for places that have no story. */
  onOpen?: () => void;
  onClose: () => void;
}) {
  const { theme } = useUnistyles();
  const palette = useAtlasPalette();
  return (
    <Animated.View entering={FadeInDown.duration(250)} exiting={FadeOutDown.duration(180)}>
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
        {onOpen ? (
          <Button label="Discover" onPress={onOpen} block />
        ) : (
          <Caption color={palette.textDim}>
            {place.listed
              ? 'Flag and location for now. Its story comes later.'
              : 'A territory, so it isn’t in the quizzes.'}
          </Caption>
        )}
      </View>
    </Animated.View>
  );
}
