// The app's colours for React Navigation, so pushed screens and their headers
// match the rest.

import { DarkTheme, DefaultTheme, type Theme } from '@react-navigation/native';
import { useColorScheme } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';

export function useNavigationTheme(): Theme {
  const base = useColorScheme() === 'dark' ? DarkTheme : DefaultTheme;
  const { colors } = useUnistyles().theme;
  return {
    ...base,
    colors: {
      ...base.colors,
      primary: colors.brand.primary,
      background: colors.surface.background,
      card: colors.surface.background,
      text: colors.content.primary,
      border: colors.border.divider,
    },
  };
}
