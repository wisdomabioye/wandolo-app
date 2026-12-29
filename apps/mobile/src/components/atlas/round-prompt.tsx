// What a round question asks, and how the player did once they answer.

import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import type { TrainerQuestion } from '@wandolo/shared';
import { Body, Title2 } from '@/components/typography';
import { Flag } from '@/components/flag';
import { useAtlasPalette } from './use-atlas-palette';

const PROMPTS: Record<TrainerQuestion['kind'], string> = {
  'flag-to-name': 'Whose flag is this?',
  'name-to-map': 'Tap it on the globe',
  'flag-to-map': 'Tap this flag’s country on the globe',
};

export function RoundPrompt({
  question,
  name,
  flagUrl,
  verdict,
}: {
  question: TrainerQuestion;
  name: string;
  flagUrl?: string | null;
  /** Shown in place of the instruction after answering. */
  verdict: string | null;
}) {
  const { theme } = useUnistyles();
  const palette = useAtlasPalette();
  return (
    <View style={{ alignItems: 'center', gap: theme.spacing.sm }}>
      <Body color={palette.textDim}>{verdict ?? PROMPTS[question.kind]}</Body>
      {question.kind === 'name-to-map' ? (
        <Title2 color={palette.text}>{name}</Title2>
      ) : (
        <Flag code={question.code} url={flagUrl} width={144} />
      )}
    </View>
  );
}
