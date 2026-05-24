// SearchBar — single-line text input with a leading magnifier and optional
// "Cancel" affordance when focused.
//
// Two modes via a discriminated `readOnly` flag:
//   - Interactive (`readOnly` falsey): caller owns `value` + `onChangeText`,
//     can submit and cancel.
//   - ReadOnly (`readOnly: true`): renders as a placeholder-only button —
//     used as the sticky search affordance on the Discover tab. Caller wires
//     `onPressReadOnly` to push to the full search route.

import { Search, X } from 'lucide-react-native';
import { useState } from 'react';
import {
  Pressable,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { ButtonText } from './typography';

interface CommonProps {
  placeholder?: string;
  style?: StyleProp<ViewStyle>;
  testID?: string;
}

interface InteractiveProps extends CommonProps {
  readOnly?: false;
  value: string;
  onChangeText: (text: string) => void;
  onSubmit?: () => void;
  onCancel?: () => void;
  autoFocus?: boolean;
}

interface ReadOnlyProps extends CommonProps {
  readOnly: true;
  onPressReadOnly: () => void;
}

export type SearchBarProps = InteractiveProps | ReadOnlyProps;

const HEIGHT = 44;

export function SearchBar(props: SearchBarProps) {
  const { theme } = useUnistyles();
  const [focused, setFocused] = useState(false);

  const fieldStyle: StyleProp<ViewStyle> = {
    flex: 1,
    height: HEIGHT,
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    paddingHorizontal: theme.spacing.base,
    backgroundColor: theme.colors.surface.inset,
    borderRadius: theme.radius.lg,
  };

  if (props.readOnly) {
    const placeholder = props.placeholder ?? 'Search countries';
    return (
      <View
        style={[{ flexDirection: 'row', alignItems: 'center' }, props.style]}
        testID={props.testID}
      >
        <Pressable
          style={fieldStyle}
          onPress={props.onPressReadOnly}
          accessibilityRole="button"
        >
          <Search size={18} color={theme.colors.content.tertiary} />
          <ButtonText color={theme.colors.content.tertiary} style={{ flex: 1 }}>
            {placeholder}
          </ButtonText>
        </Pressable>
      </View>
    );
  }

  const {
    value,
    onChangeText,
    onSubmit,
    onCancel,
    placeholder = 'Search countries',
    autoFocus = false,
  } = props;

  return (
    <View
      style={[{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }, props.style]}
      testID={props.testID}
    >
      <View style={fieldStyle}>
        <Search size={18} color={theme.colors.content.tertiary} />
        <SearchInput
          value={value}
          onChangeText={onChangeText}
          onSubmit={onSubmit}
          placeholder={placeholder}
          autoFocus={autoFocus}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          textColor={theme.colors.content.primary}
          placeholderTextColor={theme.colors.content.tertiary}
        />
        {value.length > 0 ? (
          <Pressable
            accessibilityLabel="Clear search"
            hitSlop={8}
            onPress={() => onChangeText('')}
          >
            <X size={16} color={theme.colors.content.tertiary} />
          </Pressable>
        ) : null}
      </View>
      {focused && onCancel ? (
        <Pressable accessibilityRole="button" onPress={onCancel} hitSlop={8}>
          <ButtonText color={theme.colors.brand.primary}>Cancel</ButtonText>
        </Pressable>
      ) : null}
    </View>
  );
}

interface SearchInputProps {
  value: string;
  onChangeText: (text: string) => void;
  onSubmit?: () => void;
  placeholder: string;
  autoFocus: boolean;
  onFocus: () => void;
  onBlur: () => void;
  textColor: string;
  placeholderTextColor: string;
}

function SearchInput({
  value,
  onChangeText,
  onSubmit,
  placeholder,
  autoFocus,
  onFocus,
  onBlur,
  textColor,
  placeholderTextColor,
}: SearchInputProps) {
  const props: TextInputProps = {
    value,
    onChangeText,
    onSubmitEditing: onSubmit,
    placeholder,
    autoFocus,
    onFocus,
    onBlur,
    returnKeyType: 'search',
    autoCapitalize: 'none',
    autoCorrect: false,
    placeholderTextColor,
    style: { flex: 1, color: textColor, fontSize: 16 },
  };
  return <TextInput {...props} />;
}
