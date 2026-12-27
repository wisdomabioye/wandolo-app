// "Put these in order": tap the options one by one. Tapping a chosen one before
// the last pick takes it back; the answer is reported once all are placed.

import { useState } from 'react';
import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { UNANSWERED_ANSWER, decodeOrder, encodeOrder } from '@wandolo/shared';
import { AnswerCard, type AnswerCardState } from './answer-card';
import { Caption } from './typography';

export interface OrderOptionsProps {
  options: readonly string[];
  selectedAnswer: number;
  locked: boolean;
  /** Set on the review screen to mark each place right or wrong. */
  correctAnswer?: number;
  onSelect: (answer: number) => void;
}

export function OrderOptions({
  options,
  selectedAnswer,
  locked,
  correctAnswer,
  onSelect,
}: OrderOptionsProps): React.ReactElement {
  const { theme } = useUnistyles();
  const [draft, setDraft] = useState<number[] | null>(null);
  const answered =
    selectedAnswer === UNANSWERED_ANSWER ? [] : decodeOrder(selectedAnswer, options.length);
  const picked = draft ?? answered;
  const correct =
    correctAnswer === undefined ? null : decodeOrder(correctAnswer, options.length);

  function tap(i: number): void {
    // A full order is replaced by a new one.
    const base = picked.length === options.length ? [] : picked;
    const next = base.includes(i) ? base.filter((x) => x !== i) : [...base, i];
    setDraft(next);
    if (next.length === options.length) onSelect(encodeOrder(next));
  }

  function state(i: number): AnswerCardState {
    const place = picked.indexOf(i);
    if (place < 0) return 'default';
    if (!correct) return 'selected';
    return correct[place] === i ? 'correct' : 'incorrect';
  }

  return (
    <View style={{ gap: theme.spacing.sm }}>
      {correct ? null : (
        <Caption color={theme.colors.content.tertiary}>Tap in order, first one first.</Caption>
      )}
      {options.map((opt, i) => (
        <AnswerCard
          key={opt}
          label={picked.includes(i) ? `${picked.indexOf(i) + 1}. ${opt}` : opt}
          state={state(i)}
          disabled={locked}
          onPress={() => tap(i)}
        />
      ))}
      {correct ? (
        <Caption color={theme.colors.content.secondary}>
          Correct order: {correct.map((i) => options[i]).join(' → ')}
        </Caption>
      ) : null}
    </View>
  );
}
