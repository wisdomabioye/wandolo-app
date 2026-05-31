// FactCard — "Did You Know?" item used inside Country Overview.
// Category overline + content body, optional title.

import { useUnistyles } from 'react-native-unistyles';
import type { FactCategory } from '@wandolo/shared';
import { Card } from '../card';
import { Body, Overline, Title3 } from '../typography';

export interface FactCardProps {
  category: FactCategory;
  title?: string;
  content: string;
}

export function FactCard({ category, title, content }: FactCardProps) {
  const { theme } = useUnistyles();
  return (
    <Card padding="base">
      <Overline color={theme.colors.brand.primary}>{category.toUpperCase()}</Overline>
      {title ? <Title3 style={{ marginTop: theme.spacing.xs }}>{title}</Title3> : null}
      <Body style={{ marginTop: theme.spacing.xs }} color={theme.colors.content.secondary}>
        {content}
      </Body>
    </Card>
  );
}
