// Joins two map areas into one, removing the border they share. Points on a
// shared border must be identical in both, as they are in unsimplified Natural
// Earth data.

const pointKey = ([x, y]) => `${x},${y}`;
const edgeKey = (a, b) => [pointKey(a), pointKey(b)].sort().join(' ');
const edgesOf = (ring) => ring.slice(1).map((end, i) => [ring[i], end]);
const polygonsOf = (g) => (g.type === 'Polygon' ? [g.coordinates] : g.coordinates);

/** Twice the flat area inside a closed ring: enough to tell which is biggest. */
const size = (ring) =>
  Math.abs(edgesOf(ring).reduce((sum, [a, b]) => sum + a[0] * b[1] - b[0] * a[1], 0));

/** Chain loose edges back into closed rings. */
function stitch(edges) {
  const at = new Map();
  for (const edge of edges) {
    for (const end of edge) at.set(pointKey(end), [...(at.get(pointKey(end)) ?? []), edge]);
  }
  const used = new Set();
  const rings = [];
  for (const first of edges) {
    if (used.has(first)) continue;
    used.add(first);
    const ring = [...first];
    while (pointKey(ring.at(-1)) !== pointKey(ring[0])) {
      const tail = pointKey(ring.at(-1));
      const next = at.get(tail).find((edge) => !used.has(edge));
      if (!next) throw new Error(`Open border at ${tail}`);
      used.add(next);
      ring.push(pointKey(next[0]) === tail ? next[1] : next[0]);
    }
    rings.push(ring);
  }
  return rings;
}

/** One polygon from two that share part of their outer rings, or null. */
function join([outerA, ...holesA], [outerB, ...holesB]) {
  const a = edgesOf(outerA);
  const b = edgesOf(outerB);
  const inA = new Set(a.map(([p, q]) => edgeKey(p, q)));
  const shared = new Set(b.map(([p, q]) => edgeKey(p, q)).filter((key) => inA.has(key)));
  if (shared.size === 0) return null;
  const outline = [...a, ...b].filter(([p, q]) => !shared.has(edgeKey(p, q)));
  // Anything besides the biggest ring is a gap left between the two.
  const [outer, ...gaps] = stitch(outline).sort((x, y) => size(y) - size(x));
  return [outer, ...gaps, ...holesA, ...holesB];
}

/** The geometry of `host` with `guest` made part of it. */
export function dissolve(host, guest) {
  const polygons = [...polygonsOf(host)];
  for (const polygon of polygonsOf(guest)) {
    let added = false;
    for (let i = 0; i < polygons.length && !added; i++) {
      const joined = join(polygons[i], polygon);
      if (joined) {
        polygons[i] = joined;
        added = true;
      }
    }
    if (!added) polygons.push(polygon);
  }
  return polygons.length === 1
    ? { type: 'Polygon', coordinates: polygons[0] }
    : { type: 'MultiPolygon', coordinates: polygons };
}
