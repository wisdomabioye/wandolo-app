// SegmentedControl — iOS-style horizontal switch. Reusable for any
// 2..N tab selector within a screen (country sub-tabs, profile tabs, etc).
//
// Pure presentation: caller owns `value` and `onChange`.

import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { ButtonText } from './typography';

export interface SegmentOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  options: readonly SegmentOption<T>[];
  value: T;
  onChange: (value: T) => void;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  style,
  testID,
}: SegmentedControlProps<T>) {
  const { theme } = useUnistyles();
  return (
    <View
      testID={testID}
      style={[
        {
          flexDirection: 'row',
          backgroundColor: theme.colors.surface.inset,
          borderRadius: theme.radius.lg,
          padding: 2,
          gap: 2,
        },
        style,
      ]}
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <Pressable
            key={opt.value}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            onPress={() => onChange(opt.value)}
            style={{
              flex: 1,
              paddingVertical: theme.spacing.xs,
              alignItems: 'center',
              borderRadius: theme.radius.lg - 2,
              backgroundColor: selected
                ? theme.colors.surface.card
                : 'transparent',
            }}
          >
            <ButtonText
              color={selected ? theme.colors.content.primary : theme.colors.content.tertiary}
            >
              {opt.label}
            </ButtonText>
          </Pressable>
        );
      })}
    </View>
  );
}
