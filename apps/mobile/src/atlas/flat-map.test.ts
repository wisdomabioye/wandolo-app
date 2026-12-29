import { describe, expect, it } from 'vitest';
import { flatMap } from './flat-map';
import { loadWorld } from './world';

describe('flat map', () => {
  const map = flatMap(loadWorld(), { BR: 'been', VA: 'wanted', XX: 'been' }, 360);

  it('draws the marked countries it knows, over all the land', () => {
    expect(map.shapes.map((s) => s.code)).toEqual(['BR', 'VA']);
    expect(map.land.length).toBeGreaterThan(map.shapes[0]!.path.length);
    expect(map.height).toBeGreaterThan(120);
    expect(map.height).toBeLessThan(220);
  });

  it('dots only the countries too small to see', () => {
    const [brazil, vatican] = map.shapes;
    expect(brazil!.dot).toBeNull();
    expect(vatican!.dot![0]).toBeGreaterThan(150);
  });

  it('judges smallness by what is drawn at this size', () => {
    // Lebanon is small on a card; Kiribati is wide apart but all specks.
    const marks = { LB: 'been', KI: 'been', NG: 'been' } as const;
    const dotted = (width: number) =>
      flatMap(loadWorld(), marks, width)
        .shapes.filter((s) => s.dot)
        .map((s) => s.code);
    expect(dotted(310)).toEqual(['LB', 'KI']);
    expect(dotted(3000)).toEqual(['KI']);
  });
});
