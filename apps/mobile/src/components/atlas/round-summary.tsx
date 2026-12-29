// The end of a round.

import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Button } from '@/components/button';
import { ResultDots } from '@/components/result-dots';
import { Body, Title1 } from '@/components/typography';
import { useAtlasPalette } from './use-atlas-palette';

export function RoundSummary({
  outcomes,
  xpEarned,
  onAgain,
  onDone,
}: {
  outcomes: readonly boolean[];
  xpEarned: number;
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
      {/* Small enough for ten in a row. */}
      <ResultDots size={24} outcomes={outcomes} />
      <Body color={palette.textDim} style={{ textAlign: 'center' }}>
        {outcomes.includes(false)
          ? 'The ones you missed will come back next round.'
          : 'All correct.'}
        {xpEarned > 0 ? ` +${xpEarned} XP` : ''}
      </Body>
      <Button label="Another round" onPress={onAgain} block />
      <Button label="Done" variant="ghost" onPress={onDone} block />
    </View>
  );
}
