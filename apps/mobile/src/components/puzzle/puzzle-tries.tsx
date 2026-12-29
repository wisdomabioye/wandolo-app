// The tries used at each step of the puzzle.

import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { PUZZLE_STEPS, puzzleOutcomes, type PuzzleRecord, type PuzzleStep } from '@wandolo/shared';
import { useAtlasPalette } from '@/components/atlas/use-atlas-palette';
import { ResultDots } from '@/components/result-dots';
import { Caption } from '@/components/typography';

const LABELS: Record<PuzzleStep, string> = { flag: 'Flag', map: 'Map' };

export function PuzzleTries({ record }: { record: PuzzleRecord }) {
  const { theme } = useUnistyles();
  const palette = useAtlasPalette();
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'center', gap: theme.spacing.xl }}>
      {PUZZLE_STEPS.map((step) => (
        <View key={step} style={{ alignItems: 'center', gap: theme.spacing.xs }}>
          <Caption color={palette.textDim}>{LABELS[step]}</Caption>
          <ResultDots size={22} outcomes={puzzleOutcomes(record, step)} />
        </View>
      ))}
    </View>
  );
}
