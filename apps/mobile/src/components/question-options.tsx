// The answer area for every question type: a flag grid, an ordering list, the
// world map, or stacked text cards. Used by the challenge, review and weekly
// screens so the per-type rendering lives in one place.

import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import type { ChallengeQuestionPublic } from '@wandolo/shared';
import { AnswerCard, type AnswerCardState } from './answer-card';
import { MapOptions } from './map-options';
import { OrderOptions } from './order-options';

export interface QuestionOptionsProps {
  question: Pick<ChallengeQuestionPublic, 'id' | 'type' | 'options'>;
  selectedAnswer: number;
  locked?: boolean;
  onSelect: (chosen: number) => void;
  /** Set on the review screen to reveal what was right. */
  correctAnswer?: number;
}

export function QuestionOptions({
  question,
  selectedAnswer,
  locked = false,
  onSelect,
  correctAnswer,
}: QuestionOptionsProps): React.ReactElement {
  const { theme } = useUnistyles();
  const state = (i: number): AnswerCardState => {
    if (correctAnswer === undefined) return selectedAnswer === i ? 'selected' : 'default';
    if (i === correctAnswer) return 'correct';
    return i === selectedAnswer ? 'incorrect' : 'default';
  };
  const answerProps = { selectedAnswer, locked, correctAnswer, onSelect };

  if (question.type === 'map_tap') return <MapOptions {...answerProps} />;
  if (question.type === 'put_in_order') {
    return <OrderOptions key={question.id} options={question.options} {...answerProps} />;
  }

  if (question.type === 'flag_match') {
    return (
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: theme.spacing.sm }}>
        {question.options.map((opt, i) => (
          <View key={`${question.id}-${i}`} style={{ width: '48%' }}>
            <AnswerCard
              variant="image"
              label={opt}
              imageUrl={opt}
              state={state(i)}
              disabled={locked}
              onPress={() => onSelect(i)}
            />
          </View>
        ))}
      </View>
    );
  }

  return (
    <View style={{ gap: theme.spacing.sm }}>
      {question.options.map((opt, i) => (
        <AnswerCard
          key={`${question.id}-${i}`}
          variant="text"
          label={opt}
          state={state(i)}
          disabled={locked}
          onPress={() => onSelect(i)}
        />
      ))}
    </View>
  );
}
