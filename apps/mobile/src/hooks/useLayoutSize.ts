import { useState } from 'react';
import type { LayoutChangeEvent } from 'react-native';

/** The size a view was laid out at, zero until then. */
export function useLayoutSize() {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const onLayout = ({ nativeEvent: { layout } }: LayoutChangeEvent) =>
    setSize({ width: layout.width, height: layout.height });
  return [size, onLayout] as const;
}
