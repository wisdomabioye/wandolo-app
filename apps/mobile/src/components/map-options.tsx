// "Tap the country": the question answered on the globe.

import { useMemo } from 'react';
import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { UNANSWERED_ANSWER, decodeCountry, encodeCountry } from '@wandolo/shared';
import { viewOfCountry } from '@/atlas/camera';
import { answerMarks } from '@/atlas/round';
import { loadWorld } from '@/atlas/world';
import { useLayoutSize } from '@/hooks/useLayoutSize';
import { useAtlas } from '@/query/hooks/useAtlas';
import { AtlasGlobe } from './atlas/atlas-globe';
import { Caption } from './typography';

export interface MapOptionsProps {
  selectedAnswer: number;
  locked: boolean;
  /** Set on the review screen: the globe then shows the right country. */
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
  const { entries } = useAtlas();
  // Sized from the space it is given: a card is narrower than the screen.
  const [{ width }, onLayout] = useLayoutSize();
  const reviewing = correctAnswer !== undefined;
  const picked =
    selectedAnswer === UNANSWERED_ANSWER ? null : decodeCountry(selectedAnswer);
  const answer = reviewing ? decodeCountry(correctAnswer) : undefined;

  const marks = useMemo(() => answerMarks(picked, answer), [picked, answer]);
  const focus = useMemo(() => {
    const country = answer ? loadWorld().countries.get(answer) : undefined;
    return country ? viewOfCountry(country) : null;
  }, [answer]);

  const hint = reviewing
    ? selectedAnswer === correctAnswer
      ? 'You found it.'
      : 'The right country is in green.'
    : picked === null
      ? 'Tap a country. Spin and pinch to find it.'
      : 'Picked. Tap another to change.';

  return (
    <View style={{ gap: theme.spacing.sm }}>
      <View
        style={{ aspectRatio: 1, borderRadius: theme.radius.card, overflow: 'hidden' }}
        onLayout={onLayout}
      >
        {width > 0 ? (
          <AtlasGlobe
            width={width}
            height={width}
            marks={marks}
            focus={focus}
            // Every question screen scrolls, so vertical swipes belong to the page.
            inScroll
            // Territories aren't countries, so a tap cannot land on one.
            selectable={(code) => entries.has(code)}
            onSelect={
              locked
                ? undefined
                : (country) => country && onSelect(encodeCountry(country.code))
            }
          />
        ) : null}
      </View>
      <Caption color={theme.colors.content.tertiary}>{hint}</Caption>
    </View>
  );
}
