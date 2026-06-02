// DiscoveryCard — used by the home screen "Today's discovery" slot and
// the daily discovery feed. Hero image + country name + tagline.
// Per D-04 spec.

import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { AppImage as Image } from '../app-image';
import { Card } from '../card';
import { ExploredBadge } from '../explored-badge';
import { Display3, Overline, Body } from '../typography';

export interface DiscoveryCardProps {
  countryName: string;
  /** Optional editorial headline: "Today's discovery", "Featured", etc. */
  label?: string;
  /** Short hook copy shown under the country name. */
  previewFact: string;
  /** Hero image URL (R2 / remote). Required. */
  heroImageUrl: string;
  /** Lower-quality preview shown while hero loads (per `08-ONBOARDING §1`). */
  blurhash?: string;
  /** When true, overlay a jade ✓ "Explored" badge on the hero (F-06). */
  explored?: boolean;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const HERO_ASPECT = 16 / 9;

export function DiscoveryCard({
  countryName,
  label,
  previewFact,
  heroImageUrl,
  blurhash,
  explored = false,
  onPress,
  style,
  testID,
}: DiscoveryCardProps) {
  const { theme } = useUnistyles();
  return (
    <Card
      padding="none"
      elevation="raised"
      onPress={onPress}
      accessibilityLabel={`Today's discovery: ${countryName}`}
      style={style}
      testID={testID}
    >
      <View>
        <Image
          source={{ uri: heroImageUrl }}
          placeholder={blurhash ? { blurhash } : undefined}
          style={{
            width: '100%',
            aspectRatio: HERO_ASPECT,
            borderTopLeftRadius: theme.radius.card,
            borderTopRightRadius: theme.radius.card,
          }}
          contentFit="cover"
          transition={300}
          accessibilityIgnoresInvertColors
        />
        {explored ? (
          <ExploredBadge
            style={{
              position: 'absolute',
              top: theme.spacing.sm,
              right: theme.spacing.sm,
            }}
          />
        ) : null}
      </View>
      <View style={{ padding: theme.spacing.base, gap: theme.spacing.xs }}>
        {label ? <Overline color={theme.colors.brand.primary}>{label.toUpperCase()}</Overline> : null}
        <Display3>{countryName}</Display3>
        <Body color={theme.colors.content.secondary}>{previewFact}</Body>
      </View>
    </Card>
  );
}
