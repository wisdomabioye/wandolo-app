// Shared challenge-question option renderer. Handles the two layouts —
// `flag_match` → 2-col image grid; everything else → stacked text cards — via
// the `AnswerCard` primitive. Used by BOTH the country challenge and the weekly
// challenge so the per-type rendering lives in one place.

import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import type { ChallengeQuestionPublic } from '@wandolo/shared';
import { AnswerCard, type AnswerCardState } from './answer-card';

export interface QuestionOptionsProps {
  question: Pick<ChallengeQuestionPublic, 'id' | 'type' | 'options'>;
  selectedAnswer: number;
  locked?: boolean;
  onSelect: (chosen: number) => void;
  /** Optional per-option state override (e.g. revealing correct/incorrect). */
  stateFor?: (index: number) => AnswerCardState;
}

export function QuestionOptions({
  question,
  selectedAnswer,
  locked = false,
  onSelect,
  stateFor,
}: QuestionOptionsProps): React.ReactElement {
  const { theme } = useUnistyles();
  const state = (i: number): AnswerCardState =>
    stateFor ? stateFor(i) : selectedAnswer === i ? 'selected' : 'default';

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
