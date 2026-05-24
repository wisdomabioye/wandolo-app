// QuizPreview — static mock of a challenge question. Used in D-08 onboarding
// screen 3 to give users a visual taste of the challenge UX without wiring
// the live challenge engine (that lands in H-*).
//
// Pure presentational: takes prompt + options + correctIndex, renders the
// question with the "correct" answer highlighted (no interaction).

import { View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { Check } from 'lucide-react-native';
import { Card } from './card';
import { Title3, Body } from './typography';

export interface QuizPreviewProps {
  prompt: string;
  options: readonly string[];
  correctIndex: number;
}

export function QuizPreview({ prompt, options, correctIndex }: QuizPreviewProps) {
  const { theme } = useUnistyles();
  const c = theme.colors;
  return (
    <Card elevation="raised" padding="lg" style={{ gap: theme.spacing.base }}>
      <Title3>{prompt}</Title3>
      <View style={{ gap: theme.spacing.sm }}>
        {options.map((option, i) => {
          const isCorrect = i === correctIndex;
          return (
            <View
              key={option}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
                padding: theme.spacing.md,
                borderRadius: theme.radius.md,
                backgroundColor: isCorrect
                  ? c.feedback.success.surface
                  : c.surface.backgroundAlt,
                borderWidth: 1,
                borderColor: isCorrect ? c.feedback.success.border : c.border.subtle,
              }}
            >
              <Body color={isCorrect ? c.feedback.success.text : c.content.primary}>
                {option}
              </Body>
              {isCorrect ? <Check size={18} color={c.feedback.success.text} /> : null}
            </View>
          );
        })}
      </View>
    </Card>
  );
}
