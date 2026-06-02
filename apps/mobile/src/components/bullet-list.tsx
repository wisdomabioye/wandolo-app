// Compact bullet list — an accent dot + body text per item. Used for short
// editorial lists (Why visit, Traditions). Keep these as Body (15px), never the
// 26px display serif, so they read as a list rather than headlines.

import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Body } from './typography';

export interface BulletListProps {
  items: readonly string[];
}

export function BulletList({ items }: BulletListProps) {
  const { theme } = useUnistyles();
  return (
    <View style={{ gap: theme.spacing.xs }}>
      {items.map((item) => (
        <View
          key={item}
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
            {item}
          </Body>
        </View>
      ))}
    </View>
  );
}
