// Star rating display (challenge mastery). Fills `value` of `max` stars. Shared
// by the learning-path node map and the challenge result screen.

import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Star } from 'lucide-react-native';
import { MAX_STARS } from '@wandolo/shared';

interface StarRatingProps {
  value: number;
  max?: number;
  size?: number;
}

export function StarRating({ value, max = MAX_STARS, size = 16 }: StarRatingProps) {
  const { theme } = useUnistyles();
  const filled = theme.colors.feedback.warning.base;
  const empty = theme.colors.content.tertiary;
  return (
    <View
      style={{ flexDirection: 'row', gap: 2 }}
      accessibilityLabel={`${value} of ${max} stars`}
    >
      {Array.from({ length: max }, (_, i) => {
        const on = i < value;
        return (
          <Star
            key={i}
            size={size}
            color={on ? filled : empty}
            fill={on ? filled : 'transparent'}
            strokeWidth={2}
          />
        );
      })}
    </View>
  );
}
