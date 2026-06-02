// Country Gallery tab — 3-col grid of thumbnails → tap opens full-screen
// viewer with caption + credit. Swipe support uses native ScrollView paging
// to avoid a new gesture dep.

import { useState } from 'react';
import {
  Dimensions,
  Modal,
  Pressable,
  ScrollView,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useUnistyles } from 'react-native-unistyles';
import { X } from 'lucide-react-native';
import type { Country, GalleryImage } from '@wandolo/shared';
import { AppImage as Image } from '../app-image';
import { IconButton } from '../icon-button';
import { Body, Caption } from '../typography';

export interface CountryGalleryProps {
  country: Country;
}

const COLS = 3;

export function CountryGallery({ country }: CountryGalleryProps) {
  const { theme } = useUnistyles();
  const gallery: GalleryImage[] = country.gallery ?? [];
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  if (gallery.length === 0) {
    return (
      <Body color={theme.colors.content.tertiary}>
        Photos are being curated for this country.
      </Body>
    );
  }

  const screenW = Dimensions.get('window').width;
  const gridGap = theme.spacing.xs;
  const thumbSize = (screenW - theme.spacing.base * 2 - gridGap * (COLS - 1)) / COLS;

  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: gridGap }}>
      {gallery.map((img, idx) => (
        <Pressable
          key={img.url}
          onPress={() => setOpenIndex(idx)}
          accessibilityLabel={img.caption}
        >
          <Image
            source={{ uri: img.url }}
            style={{
              width: thumbSize,
              height: thumbSize,
              borderRadius: theme.radius.sm,
              // Neutral tile shows through while the photo loads, or if the R2
              // object isn't uploaded yet — so the grid reads as placeholders,
              // not a broken layout.
              backgroundColor: theme.colors.surface.inset,
            }}
            contentFit="cover"
            transition={200}
            accessibilityIgnoresInvertColors
          />
        </Pressable>
      ))}
      <FullscreenViewer
        images={gallery}
        startIndex={openIndex}
        onClose={() => setOpenIndex(null)}
      />
    </View>
  );
}

interface FullscreenViewerProps {
  images: GalleryImage[];
  startIndex: number | null;
  onClose: () => void;
}

function FullscreenViewer({ images, startIndex, onClose }: FullscreenViewerProps) {
  const { theme } = useUnistyles();
  const insets = useSafeAreaInsets();
  const visible = startIndex !== null;
  const { width, height } = Dimensions.get('window');
  // `contentOffset` is initial-mount only. By gating the ScrollView on
  // `visible` AND keying it by startIndex, we force a fresh mount each time
  // the modal opens so the jump-to-image lands on the right page.
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.95)' }}>
        {visible ? (
        <ScrollView
          key={startIndex}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          contentOffset={{ x: startIndex * width, y: 0 }}
        >
          {images.map((img) => (
            <View
              key={img.url}
              style={{ width, height, justifyContent: 'center', alignItems: 'center' }}
            >
              <Image
                source={{ uri: img.url }}
                style={{ width: '100%', height: '70%' }}
                contentFit="contain"
                accessibilityIgnoresInvertColors
              />
              <View
                style={{
                  position: 'absolute',
                  // Clear the Android nav bar / iOS home indicator.
                  bottom: insets.bottom + theme.spacing.base,
                  left: theme.spacing.base,
                  right: theme.spacing.base,
                  gap: theme.spacing.xs,
                }}
              >
                <Body color="#FFFFFF">{img.caption}</Body>
                {img.credit ? (
                  <Caption color="rgba(255,255,255,0.7)">© {img.credit}</Caption>
                ) : null}
              </View>
            </View>
          ))}
        </ScrollView>
        ) : null}
        <View
          style={{
            position: 'absolute',
            top: insets.top + theme.spacing.sm,
            right: theme.spacing.base,
          }}
        >
          <IconButton
            accessibilityLabel="Close"
            icon={({ size }) => <X size={size} color="#FFFFFF" />}
            onPress={onClose}
          />
        </View>
      </View>
    </Modal>
  );
}
