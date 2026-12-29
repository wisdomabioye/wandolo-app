// "Been" and "Want to go", to put a country on the player's own map.

import { Check, Plus } from 'lucide-react-native';
import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import type { PlaceStatus } from '@wandolo/shared';
import { usePlace } from '@/atlas/use-place';
import { Chip } from '@/components/chip';

export const PLACE_LABELS: Record<PlaceStatus, string> = { been: 'Been', wanted: 'Want to go' };
const STATUSES = Object.keys(PLACE_LABELS) as PlaceStatus[];
const ICON_SIZE = 14;

export function PlaceChips({ code }: { code: string }) {
  const { theme } = useUnistyles();
  const { status, toggle } = usePlace(code);
  return (
    <View style={{ flexDirection: 'row', gap: theme.spacing.sm }}>
      {STATUSES.map((option) => {
        const on = status === option;
        const Icon = on ? Check : Plus;
        return (
          <Chip
            key={option}
            label={PLACE_LABELS[option]}
            selected={on}
            leftIcon={
              <Icon
                size={ICON_SIZE}
                color={on ? theme.colors.brand.primary : theme.colors.content.secondary}
              />
            }
            // The chip is short; this makes it easier to hit.
            hitSlop={theme.spacing.sm}
            onPress={() => toggle(option)}
            style={{ flex: 1 }}
          />
        );
      })}
    </View>
  );
}
