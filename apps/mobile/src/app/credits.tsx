// Author and licence for every photo (most are CC licences that require it).

import { Stack } from 'expo-router';
import { FlatList, Linking, Pressable } from 'react-native';
import { useUnistyles } from 'react-native-unistyles';
import { AppImage } from '@/components/app-image';
import { Body, Caption } from '@/components/typography';
import { getCatalog } from '@/content/catalog';

export default function CreditsScreen() {
  const { theme } = useUnistyles();
  return (
    <>
      <Stack.Screen options={{ headerShown: true, title: 'Image credits' }} />
      <FlatList
        data={getCatalog().credits}
        keyExtractor={(item) => item.image}
        style={{ backgroundColor: theme.colors.surface.background }}
        contentContainerStyle={{ padding: theme.spacing.base, gap: theme.spacing.base }}
        ListHeaderComponent={
          <Caption color={theme.colors.content.tertiary}>
            Population figures: World Bank (CC BY 4.0). Photos are resized and compressed. Tap an image to see its source.
          </Caption>
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="link"
            onPress={() => void Linking.openURL(item.sourceUrl)}
            style={{ flexDirection: 'row', gap: theme.spacing.sm, alignItems: 'center' }}
          >
            <AppImage
              source={{ uri: item.image }}
              style={{ width: 56, height: 56, borderRadius: theme.radius.card }}
            />
            <Body style={{ flex: 1 }}>
              {item.author} · {item.license}
            </Body>
          </Pressable>
        )}
      />
    </>
  );
}
