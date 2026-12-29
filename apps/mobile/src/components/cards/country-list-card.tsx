// A country in a list: its whole flag, its name and a line about it.

import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Card } from '../card';
import { Flag } from '../flag';
import { Caption, Title3 } from '../typography';

const FLAG_WIDTH = 60;

export function CountryListCard({
  code,
  name,
  flagUrl,
  caption,
  trailing,
  trailingLabel,
  onPress,
}: {
  code: string;
  name: string;
  flagUrl: string | null;
  caption: string;
  /** A score or a badge at the far end. */
  trailing?: React.ReactNode;
  /** What a screen reader says for `trailing`. */
  trailingLabel?: string;
  onPress: () => void;
}) {
  const { theme } = useUnistyles();
  return (
    <Card
      padding="base"
      onPress={onPress}
      accessibilityLabel={[name, caption, trailingLabel].filter(Boolean).join(', ')}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.md }}>
        <Flag code={code} url={flagUrl} width={FLAG_WIDTH} />
        <View style={{ flex: 1, gap: 2 }}>
          <Title3 numberOfLines={1}>{name}</Title3>
          <Caption color={theme.colors.content.tertiary}>{caption}</Caption>
        </View>
        {trailing}
      </View>
    </Card>
  );
}
