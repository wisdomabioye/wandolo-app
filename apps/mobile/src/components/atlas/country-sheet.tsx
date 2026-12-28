// The card that rises when a country is picked on the globe.

import { X } from 'lucide-react-native';
import { View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { useUnistyles } from 'react-native-unistyles';
import type { AtlasCountry } from '@/atlas/types';
import { Button } from '@/components/button';
import { IconButton } from '@/components/icon-button';
import { Caption } from '@/components/typography';
import { CountryTitle } from './country-title';
import { useAtlasPalette } from './use-atlas-palette';

export function CountrySheet({
  country,
  name,
  flagUrl,
  onOpen,
  onClose,
}: {
  country: AtlasCountry;
  name?: string;
  flagUrl?: string | null;
  /** Absent for countries that only have a flag and a location so far. */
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
            <CountryTitle country={country} name={name} flagUrl={flagUrl} />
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
          <Caption color={palette.textDim}>Flag and location for now. Its story comes later.</Caption>
        )}
      </View>
    </Animated.View>
  );
}
