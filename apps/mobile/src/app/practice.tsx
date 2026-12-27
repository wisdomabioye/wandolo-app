// Practice by topic across every country, and review of missed questions.

import { Stack, router } from 'expo-router';
import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { REVIEW_SESSION, topicSession } from '@wandolo/shared';
import { Card } from '@/components/card';
import { Body, Title3 } from '@/components/typography';
import { usePractice } from '@/query/hooks/usePractice';

export default function PracticeScreen(): React.ReactElement {
  const { theme } = useUnistyles();
  const { data } = usePractice();
  const due = data?.reviewDue ?? 0;

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: theme.colors.surface.background }}
      edges={['left', 'right', 'bottom']}
    >
      <Stack.Screen options={{ headerShown: true, title: 'Practice' }} />
      <ScrollView contentContainerStyle={{ padding: theme.spacing.base, gap: theme.spacing.sm }}>
        <Card
          padding="base"
          onPress={due ? () => router.push(`/challenge/${REVIEW_SESSION}`) : undefined}
          accessibilityLabel={`Review, ${due} questions due`}
        >
          <Title3>Review</Title3>
          <Body color={theme.colors.content.secondary}>
            {due
              ? `${due} missed question${due === 1 ? '' : 's'} ready to try again`
              : 'Nothing due. Missed questions come back here after a day.'}
          </Body>
        </Card>
        {data?.topics.map((t) => (
          <Card
            key={t.slug}
            padding="base"
            onPress={() => router.push(`/challenge/${topicSession(t.slug)}`)}
            accessibilityLabel={`${t.title}, ${t.percent}% known`}
          >
            <Title3>{t.title}</Title3>
            <Body color={theme.colors.content.secondary}>
              {t.known} of {t.total} known · {t.percent}%
            </Body>
          </Card>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
