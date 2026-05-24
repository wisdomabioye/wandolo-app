// Country detail — F-09 hero + quick stats + F-10 sub-tabs.
//
// On first mount with a resolved country, fire POST /progress/explore once
// per session per country (the API treats a re-visit as 0 XP — this is
// belt-and-braces).
//
// Viewing all 3 sub-tabs within one session triggers a second explore call
// with `completed: true` — that's the +5 XP "completed country profile" award.

import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { useUnistyles } from 'react-native-unistyles';
import { formatNumber } from '@roamer/shared';
import { CountryCulture } from '@/components/country-tabs/culture';
import { CountryGallery } from '@/components/country-tabs/gallery';
import { CountryOverview } from '@/components/country-tabs/overview';
import { ErrorState } from '@/components/error-state';
import { ERROR_STATE_PRESETS } from '@/components/error-state-presets';
import { ExploredBadge } from '@/components/explored-badge';
import { SegmentedControl } from '@/components/segmented-control';
import { Skeleton } from '@/components/skeleton';
import { StatRow } from '@/components/stat-row';
import { Display2, SerifMd } from '@/components/typography';
import { useCountryDetail } from '@/query/hooks/useCountryDetail';
import { useExploreCountry } from '@/query/hooks/useExploreCountry';
import { useRecentsStore } from '@/stores/recents';

const HERO_HEIGHT_RATIO = 0.4;
const TABS = [
  { value: 'overview', label: 'Overview' },
  { value: 'culture', label: 'Culture' },
  { value: 'gallery', label: 'Gallery' },
] as const;
type TabValue = (typeof TABS)[number]['value'];
const ALL_TABS: ReadonlySet<TabValue> = new Set(TABS.map((t) => t.value));

export default function CountryScreen() {
  const { theme } = useUnistyles();
  const params = useLocalSearchParams<{ code: string }>();
  const code = decodeURIComponent(params.code ?? '');
  const { data, isLoading, isError, refetch } = useCountryDetail(code, code.length > 0);
  const explore = useExploreCountry();

  const [tab, setTab] = useState<TabValue>('overview');
  const [viewed, setViewed] = useState<ReadonlySet<TabValue>>(new Set(['overview']));
  const firedVisitFor = useRef<string | null>(null);
  const firedCompletedFor = useRef<string | null>(null);

  const markViewed = useCallback((next: TabValue) => {
    setTab(next);
    setViewed((prev) => {
      if (prev.has(next)) return prev;
      const updated = new Set(prev);
      updated.add(next);
      return updated;
    });
  }, []);

  const addRecent = useRecentsStore((s) => s.add);

  // First-visit explore call (+10 XP if new) + recents store push.
  useEffect(() => {
    if (!data?.country) return;
    if (firedVisitFor.current === data.country.id) return;
    firedVisitFor.current = data.country.id;
    addRecent({
      id: data.country.id,
      code: data.country.code,
      name: data.country.name,
      continent: data.country.continent,
      heroImageUrl: data.country.heroImageUrl,
      flagUrl: data.country.flagUrl,
    });
    explore.mutate({ countryId: data.country.id });
  }, [data?.country, explore, addRecent]);

  // All-3-tabs-viewed → completed:true (+5 XP, once per session per country).
  useEffect(() => {
    if (!data?.country) return;
    if (data.userProgress?.completed) return; // already done
    if (firedCompletedFor.current === data.country.id) return;
    if (![...ALL_TABS].every((t) => viewed.has(t))) return;
    firedCompletedFor.current = data.country.id;
    explore.mutate({ countryId: data.country.id, completed: true });
  }, [data?.country, data?.userProgress?.completed, viewed, explore]);

  const tabContent = useMemo(() => {
    if (!data?.country) return null;
    switch (tab) {
      case 'overview':
        return <CountryOverview country={data.country} />;
      case 'culture':
        return <CountryCulture country={data.country} />;
      case 'gallery':
        return <CountryGallery country={data.country} />;
    }
  }, [tab, data?.country]);

  if (!code) {
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <Stack.Screen options={{ headerShown: true, title: 'Not found' }} />
        <ErrorState
          {...ERROR_STATE_PRESETS.countryNotFound}
          action={{ label: 'Go back', onPress: () => router.back() }}
        />
      </SafeAreaView>
    );
  }

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: theme.colors.surface.background }}>
        <Stack.Screen options={{ headerShown: true, title: '' }} />
        <Skeleton width="100%" height={300} />
        <View style={{ padding: theme.spacing.base, gap: theme.spacing.sm }}>
          <Skeleton width="70%" height={28} />
          <Skeleton width="50%" height={20} />
          <Skeleton width="100%" height={48} />
        </View>
      </View>
    );
  }

  if (isError || !data) {
    return (
      <SafeAreaView style={{ flex: 1 }}>
        <Stack.Screen options={{ headerShown: true, title: 'Error' }} />
        <ErrorState
          {...ERROR_STATE_PRESETS.networkError}
          action={{ label: 'Retry', onPress: () => void refetch() }}
        />
      </SafeAreaView>
    );
  }

  const { country, userProgress } = data;
  const explored = Boolean(userProgress);

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.surface.background }}>
      <Stack.Screen options={{ headerShown: true, title: '', headerTransparent: true }} />
      <ScrollView contentContainerStyle={{ paddingBottom: theme.spacing.xl }}>
        <Hero
          name={country.name}
          tagline={country.tagline}
          heroImageUrl={country.heroImageUrl}
          explored={explored}
        />
        <View style={{ padding: theme.spacing.base, gap: theme.spacing.lg }}>
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'flex-start',
              gap: theme.spacing.sm,
            }}
          >
            <StatRow label="Capital" value={country.capital ?? '—'} />
            <StatRow
              label="Population"
              value={country.population != null ? formatNumber(country.population) : '—'}
            />
            <StatRow
              label="Area km²"
              value={country.areaKm2 != null ? formatNumber(Math.round(country.areaKm2)) : '—'}
            />
          </View>
          <SegmentedControl options={TABS} value={tab} onChange={markViewed} />
          {tabContent}
        </View>
      </ScrollView>
    </View>
  );
}

interface HeroProps {
  name: string;
  tagline: string | null;
  heroImageUrl: string | null;
  explored: boolean;
}

function Hero({ name, tagline, heroImageUrl, explored }: HeroProps) {
  const { theme } = useUnistyles();
  return (
    <View style={{ width: '100%', aspectRatio: 1 / HERO_HEIGHT_RATIO, position: 'relative' }}>
      {heroImageUrl ? (
        <Image
          source={{ uri: heroImageUrl }}
          style={{ width: '100%', height: '100%' }}
          contentFit="cover"
          transition={300}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <View style={{ flex: 1, backgroundColor: theme.colors.surface.inset }} />
      )}
      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.55)']}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '60%' }}
      />
      <View
        style={{
          position: 'absolute',
          left: theme.spacing.base,
          right: theme.spacing.base,
          bottom: theme.spacing.base,
          gap: theme.spacing.xs,
        }}
      >
        {explored ? <ExploredBadge /> : null}
        <Display2 color="#FFFFFF">{name}</Display2>
        {tagline ? <SerifMd color="rgba(255,255,255,0.85)">{tagline}</SerifMd> : null}
      </View>
    </View>
  );
}
