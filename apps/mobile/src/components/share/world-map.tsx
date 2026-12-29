// A flat world with some countries lit.

import { useMemo } from 'react';
import Svg, { Circle, Path } from 'react-native-svg';
import { DOT_RADIUS, flatMap } from '@/atlas/flat-map';
import type { CountryMark } from '@/atlas/types';
import { loadWorld } from '@/atlas/world';
import { useAtlasPalette } from '@/components/atlas/use-atlas-palette';

export function WorldMap({
  width,
  marks,
}: {
  width: number;
  marks: Readonly<Record<string, CountryMark>>;
}) {
  const palette = useAtlasPalette();
  const map = useMemo(() => flatMap(loadWorld(), marks, width), [marks, width]);
  return (
    <Svg width={width} height={map.height}>
      <Path d={map.land} fill={palette.ocean[1]} fillOpacity={0.45} />
      {map.shapes.map((shape) => (
        <Path key={shape.code} d={shape.path} fill={palette.marks[shape.mark]} />
      ))}
      {map.shapes.map(({ code, mark, dot }) =>
        dot ? (
          <Circle key={code} cx={dot[0]} cy={dot[1]} r={DOT_RADIUS} fill={palette.marks[mark]} />
        ) : null,
      )}
    </Svg>
  );
}
