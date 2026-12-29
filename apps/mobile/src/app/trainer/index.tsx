// The flag and map trainer: pick where to practise and see what you know.

import { ScrollView } from 'react-native';
import { router, Stack } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { TRAINER_ROUND_SIZE, trainerProgress } from '@wandolo/shared';
import { poolOf, type TrainerScope } from '@/atlas/scope';
import { loadWorld } from '@/atlas/world';
import { Button } from '@/components/button';
import { ContinentGrid } from '@/components/continent-grid';
import { Body, Title1 } from '@/components/typography';
import { useProgressStore } from '@/progress/store';
import { useAtlas } from '@/query/hooks/useAtlas';

export default function TrainerScreen(): React.ReactElement {
  const { theme } = useUnistyles();
  const { entries } = useAtlas();
  const progress = useProgressStore((s) => s.progress);

  const of = (scope: TrainerScope) =>
    trainerProgress(
      progress,
      poolOf(entries, scope, loadWorld().countries).map((e) => e.code),
    );
  const open = (scope: TrainerScope) => router.push(`/trainer/${scope}`);
  const world = of('world');

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.colors.surface.background }}
      edges={['left', 'right', 'bottom']}
    >
      <Stack.Screen options={{ headerShown: true, title: 'Flag & map trainer' }} />
      <ScrollView contentContainerStyle={{ padding: theme.spacing.lg, gap: theme.spacing.lg }}>
        <Title1>
          {world.learned} of {world.total} countries learned
        </Title1>
        <Body color={theme.colors.content.secondary}>
          A country is learned when you name its flag and find it on the globe, both by name and by
          flag.
          {world.missed ? ` ${world.missed} to try again.` : ''}
        </Body>
        <Button
          label={`${TRAINER_ROUND_SIZE} from the whole world`}
          size="lg"
          block
          onPress={() => open('world')}
        />
        <ContinentGrid
          subtitleOf={(c) => {
            const { learned, total, missed } = of(c);
            return `${learned}/${total} learned${missed ? ` · ${missed} missed` : ''}`;
          }}
          onPress={open}
        />
      </ScrollView>
    </SafeAreaView>
  );
}
