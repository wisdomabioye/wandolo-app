// FactCard — "Did You Know?" item used inside Country Overview.
// Category overline + content body, optional title, optional illustrative image.

import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import type { FactCategory } from '@wandolo/shared';
import { AppImage as Image } from '../app-image';
import { Card } from '../card';
import { Body, Overline, Title3 } from '../typography';

export interface FactCardProps {
  category: FactCategory;
  title?: string;
  content: string;
  /** Optional illustrative image — rendered above the text when present.
   *  Mirrors CultureCard so image-bearing cards look consistent. */
  imageUrl?: string | null;
}

export function FactCard({ category, title, content, imageUrl }: FactCardProps) {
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
      <View style={{ padding: theme.spacing.base }}>
        <Overline color={theme.colors.brand.primary}>{category.toUpperCase()}</Overline>
        {title ? <Title3 style={{ marginTop: theme.spacing.xs }}>{title}</Title3> : null}
        <Body style={{ marginTop: theme.spacing.xs }} color={theme.colors.content.secondary}>
          {content}
        </Body>
      </View>
    </Card>
  );
}
