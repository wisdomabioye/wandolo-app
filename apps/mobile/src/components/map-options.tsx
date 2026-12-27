// "Tap the country": the same flat world map as the journal.

import { useMemo } from 'react';
import { View, useWindowDimensions } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { UNANSWERED_ANSWER, decodeCountry, encodeCountry } from '@wandolo/shared';
import { loadWorldFeatures } from '@/lib/world-features';
import { Caption } from './typography';
import { WorldMap } from './world-map';

export interface MapOptionsProps {
  selectedAnswer: number;
  locked: boolean;
  /** Set on the review screen: the map then shows the right country. */
  correctAnswer?: number;
  onSelect: (answer: number) => void;
}

export function MapOptions({
  selectedAnswer,
  locked,
  correctAnswer,
  onSelect,
}: MapOptionsProps): React.ReactElement {
  const { theme } = useUnistyles();
  const width = useWindowDimensions().width - theme.spacing.lg * 2;
  const shown = correctAnswer ?? selectedAnswer;
  const highlighted = useMemo(
    () => (shown === UNANSWERED_ANSWER ? [] : [decodeCountry(shown)]),
    [shown],
  );
  const hint =
    correctAnswer !== undefined
      ? selectedAnswer === correctAnswer
        ? 'You found it.'
        : 'The right country is highlighted.'
      : selectedAnswer === UNANSWERED_ANSWER
        ? 'Tap a country. Pinch or double-tap to zoom.'
        : 'Picked. Tap another to change.';

  return (
    <View style={{ gap: theme.spacing.sm }}>
      <WorldMap
        width={width}
        height={Math.round(width * 0.75)}
        features={loadWorldFeatures()}
        visitedCodes={highlighted}
        onSelectCountry={locked ? undefined : (code) => onSelect(encodeCountry(code))}
      />
      <Caption color={theme.colors.content.tertiary}>{hint}</Caption>
    </View>
  );
}
