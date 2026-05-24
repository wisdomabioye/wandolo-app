// SettingRow — single-line list item used by the settings screen.
// Variants:
//   - Toggle    — label on left, Switch on right
//   - Disclosure — label on left, ChevronRight + onPress
//   - Action    — label on left (often destructive), onPress
//
// All driven by token spacing/colors. Composes inside <Card padding="none">.

import { Pressable, Switch, View } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { ChevronRight } from 'lucide-react-native';
import { Body, Caption } from './typography';

interface BaseRowProps {
  label: string;
  description?: string;
}

export interface ToggleRowProps extends BaseRowProps {
  kind: 'toggle';
  value: boolean;
  onValueChange: (next: boolean) => void;
  disabled?: boolean;
}

export interface DisclosureRowProps extends BaseRowProps {
  kind: 'disclosure';
  value?: string;
  onPress: () => void;
}

export interface ActionRowProps extends BaseRowProps {
  kind: 'action';
  /** Render as destructive (red label). */
  destructive?: boolean;
  onPress: () => void;
}

export type SettingRowProps = ToggleRowProps | DisclosureRowProps | ActionRowProps;

const ROW_HEIGHT = 56;

export function SettingRow(props: SettingRowProps) {
  const { theme } = useUnistyles();
  const c = theme.colors;

  const labelColor =
    props.kind === 'action' && props.destructive ? c.feedback.danger.base : c.content.primary;

  const content = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        minHeight: ROW_HEIGHT,
        paddingHorizontal: theme.spacing.base,
        paddingVertical: theme.spacing.sm,
        gap: theme.spacing.md,
      }}
    >
      <View style={{ flex: 1, gap: 2 }}>
        <Body color={labelColor}>{props.label}</Body>
        {props.description ? (
          <Caption color={c.content.tertiary}>{props.description}</Caption>
        ) : null}
      </View>
      {props.kind === 'toggle' ? (
        <Switch
          value={props.value}
          onValueChange={props.onValueChange}
          disabled={props.disabled}
          trackColor={{ true: c.brand.primary, false: c.border.strong }}
          ios_backgroundColor={c.border.subtle}
          thumbColor={c.surface.background}
        />
      ) : null}
      {props.kind === 'disclosure' ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.xs }}>
          {props.value ? <Caption color={c.content.tertiary}>{props.value}</Caption> : null}
          <ChevronRight size={18} color={c.content.tertiary} />
        </View>
      ) : null}
    </View>
  );

  if (props.kind === 'toggle') {
    return content;
  }
  return (
    <Pressable
      accessibilityRole="button"
      onPress={props.onPress}
      style={({ pressed }) => ({
        backgroundColor: pressed ? c.surface.pressed : 'transparent',
      })}
    >
      {content}
    </Pressable>
  );
}
