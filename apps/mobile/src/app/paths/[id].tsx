// Path detail — L-03. Ordered country list + sticky Continue button.

import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { Check, Circle, Lock, Star } from 'lucide-react-native';
import type { PathCountry } from '@wandolo/shared';
import { AppImage as Image } from '@/components/app-image';
import { Button } from '@/components/button';
import { Card } from '@/components/card';
import { ErrorState } from '@/components/error-state';
import { ERROR_STATE_PRESETS } from '@/components/error-state-presets';
import { Skeleton } from '@/components/skeleton';
import { StarRating } from '@/components/star-rating';
import { Body, Caption, Display3, Mono, Title3 } from '@/components/typography';
import { usePathDetail } from '@/query/hooks/usePaths';

export default function PathDetailScreen() {
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ id: string }>();
  const idOrSlug = decodeURIComponent(params.id ?? '');
  const { data, isLoading, isError, refetch } = usePathDetail(idOrSlug, idOrSlug.length > 0);

  const nextCountry = useMemo<PathCountry | null>(() => {
    if (!data) return null;
    return data.countries.find((c) => !c.completed) ?? null;
  }, [data]);

  if (!idOrSlug) {
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <Stack.Screen options={{ headerShown: true, title: 'Path' }} />
        <ErrorState
          {...ERROR_STATE_PRESETS.countryNotFound}
          action={{ label: 'Go back', onPress: () => router.back() }}
        />
      </SafeAreaView>
    );
  }

  if (isLoading) {
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <Stack.Screen options={{ headerShown: true, title: '' }} />
        <View style={{ padding: theme.spacing.base, gap: theme.spacing.sm }}>
          <Skeleton width="100%" height={180} borderRadius={theme.radius.card} />
          {[0, 1, 2, 3, 4].map((i) => (
            <Skeleton key={i} width="100%" height={64} borderRadius={theme.radius.card} />
          ))}
        </View>
      </SafeAreaView>
    );
  }

  if (isError || !data) {
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <Stack.Screen options={{ headerShown: true, title: 'Path' }} />
        <ErrorState
          {...ERROR_STATE_PRESETS.networkError}
          action={{ label: 'Retry', onPress: () => void refetch() }}
        />
      </SafeAreaView>
    );
  }

  const { path, countries } = data;
  const doneCount = countries.filter((c) => c.completed).length;
  const total = countries.length;
  const allDone = total > 0 && doneCount === total;
  const ctaLabel = allDone
    ? 'Path complete'
    : nextCountry
      ? `Continue: ${nextCountry.name}`
      : 'Start';

  function onContinue() {
    if (allDone) {
      router.back();
      return;
    }
    const target = nextCountry ?? countries[0];
    if (target) router.push(`/country/${target.code}`);
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: theme.colors.surface.background }}>
      <Stack.Screen options={{ headerShown: true, title: path.title }} />
      <FlatList
        data={countries}
        keyExtractor={(c) => c.id}
        contentContainerStyle={{
          padding: theme.spacing.base,
          gap: theme.spacing.sm,
          paddingBottom: insets.bottom + theme.spacing.xl * 2,
        }}
        ListHeaderComponent={
          <View style={{ gap: theme.spacing.sm, marginBottom: theme.spacing.base }}>
            {path.coverImageUrl ? (
              <Image
                source={{ uri: path.coverImageUrl }}
                style={{
                  width: '100%',
                  aspectRatio: 16 / 9,
                  borderRadius: theme.radius.card,
                }}
                contentFit="cover"
                accessibilityIgnoresInvertColors
              />
            ) : null}
            <Display3>{path.title}</Display3>
            {path.description ? (
              <Body color={theme.colors.content.secondary}>{path.description}</Body>
            ) : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: theme.spacing.sm }}>
              <Caption color={theme.colors.content.tertiary}>
                {doneCount} / {total} countries · {path.progress}%
              </Caption>
              <Star size={14} color={theme.colors.feedback.warning.base} fill={theme.colors.feedback.warning.base} />
              <Mono color={theme.colors.content.tertiary}>
                {path.starsEarned}/{path.starsPossible}
              </Mono>
            </View>
          </View>
        }
        renderItem={({ item }) => {
          const Icon = item.completed ? Check : item.explored ? Circle : Lock;
          const iconColor = item.completed
            ? theme.colors.feedback.success.base
            : item.explored
              ? theme.colors.feedback.warning.base
              : theme.colors.content.tertiary;
          return (
            <Card padding="base" onPress={() => router.push(`/country/${item.code}`)}>
              <View
                style={{
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: theme.spacing.sm,
                }}
              >
                <Icon size={20} color={iconColor} />
                <View style={{ flex: 1, gap: 2 }}>
                  <Title3>{item.name}</Title3>
                  <Caption color={theme.colors.content.tertiary}>
                    {item.continent}
                    {item.completed ? ' · Completed' : item.explored ? ' · In progress' : ''}
                  </Caption>
                </View>
                {/* Challenge mastery for this node (best-of stars, 0–3). */}
                <StarRating value={item.stars} size={16} />
              </View>
            </Card>
          );
        }}
      />
      <View
        style={{
          position: 'absolute',
          left: theme.spacing.base,
          right: theme.spacing.base,
          bottom: insets.bottom + theme.spacing.base,
        }}
      >
        <Button label={ctaLabel} block onPress={onContinue} />
      </View>
    </SafeAreaView>
  );
}
