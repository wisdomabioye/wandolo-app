// Country detail — F-09 hero + quick stats + F-10 sub-tabs.
//
// On first mount with a resolved country, fire POST /progress/explore once
// per session per country (the engine treats a re-visit as 0 XP — this is
// belt-and-braces).
//
// Viewing all 3 sub-tabs within one session triggers a second explore call
// with `completed: true` — that's the +5 XP "completed country profile" award.

import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useUnistyles } from 'react-native-unistyles';
import { formatNumber } from '@wandolo/shared';
import { Heart } from 'lucide-react-native';
import { AppImage as Image } from '@/components/app-image';
import { PlaceChips } from '@/components/atlas/place-chips';
import { WhereIsIt } from '@/components/atlas/where-is-it';
import { Button } from '@/components/button';
import { ConfirmModal } from '@/components/confirm-modal';
import { CountryCulture } from '@/components/country-tabs/culture';
import { CountryGallery } from '@/components/country-tabs/gallery';
import { CountryOverview } from '@/components/country-tabs/overview';
import { ErrorState } from '@/components/error-state';
import { ERROR_STATE_PRESETS } from '@/components/error-state-presets';
import { ExploredBadge } from '@/components/explored-badge';
import { IconButton } from '@/components/icon-button';
import { JournalNoteModal } from '@/components/journal-note-modal';
import { SegmentedControl } from '@/components/segmented-control';
import { Skeleton } from '@/components/skeleton';
import { StatRow } from '@/components/stat-row';
import { SerifSm } from '@/components/typography';
import { useCountryDetail } from '@/query/hooks/useCountryDetail';
import { useExploreCountry } from '@/query/hooks/useExploreCountry';
import { useToggleJournal } from '@/query/hooks/useJournal';
import { useRecentsStore } from '@/stores/recents';
import { usePullRefresh } from '@/hooks/usePullRefresh';

const HERO_HEIGHT_RATIO = 0.55;
const TABS = [
  { value: 'overview', label: 'Overview' },
  { value: 'culture', label: 'Culture' },
  { value: 'gallery', label: 'Gallery' },
] as const;
type TabValue = (typeof TABS)[number]['value'];
const ALL_TABS: ReadonlySet<TabValue> = new Set(TABS.map((t) => t.value));

export default function CountryScreen() {
  const { theme } = useUnistyles();
  const safeAreaInsets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ code: string }>();
  const code = decodeURIComponent(params.code ?? '');
  const { data, isLoading, isError, refetch } = useCountryDetail(code, code.length > 0);
  const explore = useExploreCountry();
  const { refreshing, onRefresh } = usePullRefresh(refetch);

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
  const toggleJournal = useToggleJournal();
  const [noteOpen, setNoteOpen] = useState(false);
  const [removeOpen, setRemoveOpen] = useState(false);
  const [journalError, setJournalError] = useState<string | null>(null);

  const handleHeartPress = useCallback(() => {
    setJournalError(null);
    if (!data?.country) return;
    if (data.userProgress?.savedToJournal) {
      setRemoveOpen(true);
    } else {
      setNoteOpen(true);
    }
  }, [data?.country, data?.userProgress?.savedToJournal]);

  const handleSaveJournal = useCallback(
    (note: string | null) => {
      if (!data?.country) return;
      toggleJournal.mutate(
        { countryId: data.country.id, ...(note !== null ? { note } : {}) },
        {
          onSuccess: () => setNoteOpen(false),
          onError: (err) =>
            setJournalError(err instanceof Error ? err.message : 'Could not save.'),
        },
      );
    },
    [data?.country, toggleJournal],
  );

  const handleSkipNote = useCallback(() => {
    if (!data?.country) return;
    toggleJournal.mutate(
      { countryId: data.country.id },
      {
        onSuccess: () => setNoteOpen(false),
        onError: (err) =>
          setJournalError(err instanceof Error ? err.message : 'Could not save.'),
      },
    );
  }, [data?.country, toggleJournal]);

  const handleConfirmRemove = useCallback(() => {
    if (!data?.country) return;
    toggleJournal.mutate(
      { countryId: data.country.id, remove: true },
      {
        onSuccess: () => setRemoveOpen(false),
        onError: (err) =>
          setJournalError(err instanceof Error ? err.message : 'Could not remove.'),
      },
    );
  }, [data?.country, toggleJournal]);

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
          {...ERROR_STATE_PRESETS.loadFailed}
          action={{ label: 'Retry', onPress: () => void refetch() }}
        />
      </SafeAreaView>
    );
  }

  const { country, userProgress } = data;
  const explored = Boolean(userProgress);

  const isSaved = Boolean(userProgress?.savedToJournal);

  return (
    <View style={{ flex: 1, backgroundColor: theme.colors.surface.background }}>
      {/* Normal opaque header (the country name as title) — consistent with the
          other detail screens; it owns the status-bar inset so the hero sits
          below the bar instead of bleeding under it. */}
      <Stack.Screen
        options={{
          headerShown: true,
          title: country.name,
          headerRight: () => (
            <IconButton
              accessibilityLabel={isSaved ? 'Remove from journal' : 'Save to journal'}
              icon={({ size, color }) => (
                <Heart
                  size={size}
                  color={isSaved ? theme.colors.feedback.danger.base : color}
                  fill={isSaved ? theme.colors.feedback.danger.base : 'transparent'}
                />
              )}
              onPress={handleHeartPress}
            />
          ),
        }}
      />
      <ScrollView
        // Clear the floating "Quick Challenge" button (it sits at
        // insets.bottom + base and is ~52px tall) so it never covers the last
        // content at the bottom of the page.
        contentContainerStyle={{ paddingBottom: safeAreaInsets.bottom + theme.spacing.base + 80 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
      >
        <WhereIsIt code={country.code} name={country.name} flagUrl={country.flagUrl} />
        <Hero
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
          <PlaceChips code={country.code} />
          <SegmentedControl options={TABS} value={tab} onChange={markViewed} />
          {tabContent}
        </View>
      </ScrollView>
      <View
        style={{
          position: 'absolute',
          right: theme.spacing.base,
          // `safeAreaInsets.bottom` keeps the floating CTA clear of the iOS
          // home-indicator + Android nav bar on notch-heavy devices.
          bottom: safeAreaInsets.bottom + theme.spacing.base,
        }}
      >
        <Button
          label="Quick Challenge"
          onPress={() => router.push(`/challenge/${country.code}`)}
        />
      </View>

      <JournalNoteModal
        visible={noteOpen}
        initialNote={userProgress?.journalNote ?? null}
        loading={toggleJournal.isPending}
        onSave={handleSaveJournal}
        onSkip={handleSkipNote}
        onCancel={() => {
          setNoteOpen(false);
          setJournalError(null);
        }}
      />
      <ConfirmModal
        visible={removeOpen}
        title="Remove from journal?"
        description={
          journalError ??
          'This clears the country from your journal. You can re-save it anytime.'
        }
        confirmLabel="Remove"
        cancelLabel="Keep"
        destructive
        loading={toggleJournal.isPending}
        onConfirm={handleConfirmRemove}
        onCancel={() => {
          setRemoveOpen(false);
          setJournalError(null);
        }}
      />
    </View>
  );
}

interface HeroProps {
  tagline: string | null;
  heroImageUrl: string | null;
  explored: boolean;
}

function Hero({ tagline, heroImageUrl, explored }: HeroProps) {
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
      {/* Stronger bottom scrim so the tagline reads over any photo. */}
      <LinearGradient
        colors={['transparent', 'rgba(0,0,0,0.45)', 'rgba(0,0,0,0.85)']}
        style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: '65%' }}
      />
      {/* The country name lives in the header now; the hero carries the
          explored badge + the editorial tagline (kept compact so it reads). */}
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
        {tagline ? (
          <SerifSm
            color="#FFFFFF"
            style={{
              textShadowColor: 'rgba(0,0,0,0.65)',
              textShadowOffset: { width: 0, height: 1 },
              textShadowRadius: 4,
            }}
          >
            {tagline}
          </SerifSm>
        ) : null}
      </View>
    </View>
  );
}
