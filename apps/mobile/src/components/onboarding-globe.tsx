// The turning globe that opens and closes onboarding.

import { View } from 'react-native';
import { useLayoutSize } from '@/hooks/useLayoutSize';
import { AtlasGlobe } from './atlas/atlas-globe';

export function OnboardingGlobe() {
  const [area, onLayout] = useLayoutSize();
  return (
    <View style={{ flex: 1 }} onLayout={onLayout}>
      {area.width > 0 ? <AtlasGlobe width={area.width} height={area.height} spin /> : null}
    </View>
  );
}
