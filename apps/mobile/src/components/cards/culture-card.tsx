// CultureCard — image + name + optional description. Used by Cuisine and
// Landmarks sections inside the Country Culture sub-tab.

import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { AppImage as Image } from '../app-image';
import { Card } from '../card';
import { Body, Title3 } from '../typography';

export interface CultureCardProps {
  name: string;
  /** Optional; omitted for items where the data model only has a name (cuisine). */
  description?: string;
  imageUrl?: string | null;
}

export function CultureCard({ name, description, imageUrl }: CultureCardProps) {
  const { theme } = useUnistyles();
  return (
    <Card padding="none">
      {imageUrl ? (
        <Image
          source={{ uri: imageUrl }}
          style={{
            width: '100%',
            aspectRatio: 16 / 9,
            borderTopLeftRadius: theme.radius.card,
            borderTopRightRadius: theme.radius.card,
          }}
          contentFit="cover"
          accessibilityIgnoresInvertColors
        />
      ) : null}
      <View style={{ padding: theme.spacing.base, gap: theme.spacing.xs }}>
        <Title3>{name}</Title3>
        {description ? (
          <Body color={theme.colors.content.secondary}>{description}</Body>
        ) : null}
      </View>
    </Card>
  );
}
