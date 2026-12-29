// Rows that belong together: one surface, a hairline between each.

import { Children } from 'react';
import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Card } from './card';

export function ListGroup({ children }: { children: React.ReactNode }) {
  const { theme } = useUnistyles();
  return (
    <Card padding="none">
      {Children.toArray(children).map((row, i) => (
        <View
          key={i}
          style={i > 0 ? { borderTopWidth: 1, borderTopColor: theme.colors.border.divider } : null}
        >
          {row}
        </View>
      ))}
    </Card>
  );
}
