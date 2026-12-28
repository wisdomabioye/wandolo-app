// The world drawn once as a flat picture where each country's colour is its id
// (red channel = index into World.ids + 1, black = sea). The shader wraps it
// round the globe and looks the real colours up.

import { FillType, Skia, type SkImage } from '@shopify/react-native-skia';
import { polygonsOf } from '@/atlas/geometry';
import type { World } from '@/atlas/world';

/** Equirectangular, about 10 km a pixel at the equator. */
export const ID_MAP_WIDTH = 4096;
export const ID_MAP_HEIGHT = ID_MAP_WIDTH / 2;

function draw(world: World): SkImage {
  const surface = Skia.Surface.Make(ID_MAP_WIDTH, ID_MAP_HEIGHT);
  if (!surface) throw new Error('No surface for the map picture');
  const canvas = surface.getCanvas();
  canvas.clear(Skia.Color('#000000'));
  const paint = Skia.Paint();
  // Blended edge pixels would read as some other country's id.
  paint.setAntiAlias(false);
  const scale = ID_MAP_WIDTH / 360;

  for (const feature of world.features) {
    const id = world.ids.indexOf(feature.properties.code) + 1;
    const path = Skia.Path.Make();
    path.setFillType(FillType.EvenOdd);
    for (const polygon of polygonsOf(feature)) {
      for (const ring of polygon) {
        ring.forEach(([lon, lat], i) => {
          const x = (lon! + 180) * scale;
          const y = (90 - lat!) * scale;
          if (i === 0) path.moveTo(x, y);
          else path.lineTo(x, y);
        });
        path.close();
      }
    }
    paint.setColor(Skia.Color(`#${id.toString(16).padStart(2, '0')}0000`));
    canvas.drawPath(path, paint);
  }
  surface.flush();
  return surface.makeImageSnapshot();
}

let cached: SkImage | null = null;

export function loadIdMap(world: World): SkImage {
  cached ??= draw(world);
  return cached;
}
