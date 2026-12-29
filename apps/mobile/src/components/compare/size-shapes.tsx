// The two countries' outlines, one over the other at the same scale.

import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { nearMainland } from '@/atlas/geometry';
import { silhouettes } from '@/atlas/silhouette';
import { loadWorld } from '@/atlas/world';
import { useLayoutSize } from '@/hooks/useLayoutSize';

const HEIGHT = 220;
const DOT_RADIUS = 3;

export function SizeShapes({
  codes,
  colours,
}: {
  codes: readonly [string, string];
  colours: readonly [string, string];
}) {
  const [{ width }, onLayout] = useLayoutSize();
  const outlines = useMemo(() => {
    if (width === 0) return null;
    const world = loadWorld();
    const shape = (code: string) =>
      nearMainland(world.features.filter((f) => f.properties.code === code));
    return silhouettes([shape(codes[0]), shape(codes[1])], width, HEIGHT);
  }, [codes, width]);
  // The larger goes underneath, so the smaller can be seen.
  const { countries } = loadWorld();
  const order =
    countries.get(codes[0])!.radius >= countries.get(codes[1])!.radius
      ? ([0, 1] as const)
      : ([1, 0] as const);

  return (
    <View style={{ height: HEIGHT }} onLayout={onLayout}>
      {outlines ? (
        <Svg width={width} height={HEIGHT}>
          {order.map((i) => (
            <Path
              key={i}
              d={outlines[i].path}
              fill={colours[i]}
              fillOpacity={0.55}
              stroke={colours[i]}
              strokeWidth={1.5}
            />
          ))}
          {/* Over both outlines, so the larger can't hide it. */}
          {order.map((i) =>
            outlines[i].speck ? (
              <Circle key={i} cx={width / 2} cy={HEIGHT / 2} r={DOT_RADIUS} fill={colours[i]} />
            ) : null,
          )}
        </Svg>
      ) : null}
    </View>
  );
}
