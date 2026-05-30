// EmptyState — used everywhere a list / view has nothing to render.
// Per D-12 spec + `04-DESIGN-BRIEF §8`.
//
// Single base component; five preset configurations live in
// `empty-state-presets.ts` so call sites can do
// `<EmptyState {...EMPTY_STATES.journal} />`.

import { View, type StyleProp, type ViewStyle } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import type { LucideIcon } from 'lucide-react-native';
import { Title2, Body } from './typography';
import { Button } from './button';

export interface EmptyStateProps {
  Icon: LucideIcon;
  title: string;
  description: string;
  /** Optional CTA shown below the description. */
  action?: {
    label: string;
    onPress: () => void;
  };
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

const ICON_SIZE = 56;

export function EmptyState({
  Icon,
  title,
  description,
  action,
  style,
  testID,
}: EmptyStateProps) {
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
          backgroundColor: theme.colors.brand.primarySurface,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon size={ICON_SIZE} color={theme.colors.brand.primary} strokeWidth={1.5} />
      </View>
      <Title2 style={{ textAlign: 'center' }}>{title}</Title2>
      <Body color={theme.colors.content.secondary} style={{ textAlign: 'center' }}>
        {description}
      </Body>
      {action ? (
        // Button defaults to `alignSelf: 'flex-start'`, which overrides the
        // parent's `alignItems: 'center'`. Force centering here so the CTA
        // sits under the centered title/description instead of left-flushing.
        <Button
          label={action.label}
          variant="primary"
          onPress={action.onPress}
          style={{ alignSelf: 'center' }}
        />
      ) : null}
    </View>
  );
}
