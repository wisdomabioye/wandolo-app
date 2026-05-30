// ErrorState — visual variant of EmptyState for failure scenarios.
// Per D-13 spec. Same shape, danger-tinted icon background.
//
// Reuses the EmptyState layout completely; only the icon surface color
// changes (brand → danger). Composing rather than duplicating.

import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import type { LucideIcon } from 'lucide-react-native';
import { Title2, Body } from './typography';
import { Button } from './button';

export interface ErrorStateProps {
  Icon: LucideIcon;
  title: string;
  description: string;
  /** Primary CTA (typically "Retry" or "Try again"). */
  action?: {
    label: string;
    onPress: () => void;
  };
  /** Secondary CTA (typically "Go back" or "Settings"). */
  secondaryAction?: {
    label: string;
    onPress: () => void;
  };
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const ICON_SIZE = 56;

export function ErrorState({
  Icon,
  title,
  description,
  action,
  secondaryAction,
  style,
  testID,
}: ErrorStateProps) {
  const { theme } = useUnistyles();
  return (
    <View
      testID={testID}
      style={[
        {
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          paddingHorizontal: theme.spacing.xl,
          gap: theme.spacing.md,
        },
        style,
      ]}
    >
      <View
        style={{
          width: ICON_SIZE + 16,
          height: ICON_SIZE + 16,
          borderRadius: (ICON_SIZE + 16) / 2,
          backgroundColor: theme.colors.feedback.danger.surface,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon size={ICON_SIZE} color={theme.colors.feedback.danger.base} strokeWidth={1.5} />
      </View>
      <Title2 style={{ textAlign: 'center' }}>{title}</Title2>
      <Body color={theme.colors.content.secondary} style={{ textAlign: 'center' }}>
        {description}
      </Body>
      {/* Button defaults to `alignSelf: 'flex-start'`, which overrides the
          parent's `alignItems: 'center'`. Force centering so the CTAs sit
          under the centered title/description instead of left-flushing. */}
      {action ? (
        <Button
          label={action.label}
          variant="primary"
          onPress={action.onPress}
          style={{ alignSelf: 'center' }}
        />
      ) : null}
      {secondaryAction ? (
        <Button
          label={secondaryAction.label}
          variant="ghost"
          onPress={secondaryAction.onPress}
          style={{ alignSelf: 'center' }}
        />
      ) : null}
    </View>
  );
}
