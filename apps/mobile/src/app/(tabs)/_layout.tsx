// Bottom tab bar — per D-05 spec + 04-DESIGN-BRIEF §Tab bar.
// 5 V1 tabs: Explore (globe), Discover (daily), Challenge, Journal, Profile.
//
// Uses `expo-router/Tabs` (stable wrapper around @react-navigation/bottom-tabs)
// — NOT `unstable-native-tabs`. Vector icons via `lucide-react-native` so we
// don't ship rasterized PNGs per tab.

import { Tabs } from 'expo-router';
import { useUnistyles } from 'react-native-unistyles';
import {
  Globe,
  Sparkles,
  Trophy,
  BookHeart,
  User,
  type LucideIcon,
} from 'lucide-react-native';

/** Single source of truth for tab metadata. */
const TABS: readonly {
  name: string;
  title: string;
  Icon: LucideIcon;
}[] = [
  { name: 'index', title: 'Explore', Icon: Globe },
  { name: 'discover', title: 'Discover', Icon: Sparkles },
  { name: 'challenge', title: 'Challenge', Icon: Trophy },
  { name: 'journal', title: 'Journal', Icon: BookHeart },
  { name: 'profile', title: 'Profile', Icon: User },
];

const ICON_SIZE = 24;

export default function TabsLayout() {
  const { theme } = useUnistyles();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.colors.navigation.iconActive,
        tabBarInactiveTintColor: theme.colors.navigation.iconInactive,
        tabBarStyle: {
          backgroundColor: theme.colors.surface.tabBar,
          borderTopColor: theme.colors.border.subtle,
        },
        tabBarLabelStyle: {
          fontFamily: theme.typography.fonts.body.medium,
          fontSize: 11,
        },
      }}
    >
      {TABS.map(({ name, title, Icon }) => (
        <Tabs.Screen
          key={name}
          name={name}
          options={{
            title,
            tabBarIcon: ({ color }) => <Icon size={ICON_SIZE} color={color} />,
          }}
        />
      ))}
    </Tabs>
  );
}
