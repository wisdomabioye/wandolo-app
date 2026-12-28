// The end of a round.

import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Button } from '@/components/button';
import { ResultDots } from '@/components/result-dots';
import { Title1 } from '@/components/typography';
import { useAtlasPalette } from './use-atlas-palette';

export function RoundSummary({
  outcomes,
  onAgain,
  onDone,
}: {
  outcomes: readonly boolean[];
  onAgain: () => void;
  onDone: () => void;
}) {
  const { theme } = useUnistyles();
  const palette = useAtlasPalette();
  return (
    <View style={{ flex: 1, justifyContent: 'center', padding: theme.spacing.base, gap: theme.spacing.lg }}>
      <Title1 color={palette.text} style={{ textAlign: 'center' }}>
        {outcomes.filter(Boolean).length} of {outcomes.length}
      </Title1>
      <ResultDots outcomes={outcomes} />
      <Button label="Play again" onPress={onAgain} block />
      <Button label="Done" variant="ghost" onPress={onDone} block />
    </View>
  );
}
