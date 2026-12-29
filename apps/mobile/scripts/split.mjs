// Cuts a map area along a line of latitude, where the source draws a border
// other than the recognised one.

/** Where the edge from `a` to `b` reaches the latitude. */
const crossing = ([x0, y0], [x1, y1], lat) => [x0 + ((x1 - x0) * (lat - y0)) / (y1 - y0), lat];

const same = (a, b) => a[0] === b[0] && a[1] === b[1];
const closed = (points) => {
  const ring = points.filter((p, i) => i === 0 || !same(p, points[i - 1]));
  return same(ring[0], ring.at(-1)) ? ring : [...ring, ring[0]];
};

/** A closed ring as the parts north and south of `lat`. It must dip south of
 *  the line just once, and not where the ring starts. */
export function splitAtLatitude(ring, lat) {
  const isSouth = ring.map(([, y]) => y < lat);
  const first = isSouth.indexOf(true);
  const last = isSouth.lastIndexOf(true);
  if (first <= 0 || last === ring.length - 1 || isSouth.slice(first, last).includes(false)) {
    throw new Error(`Cannot split the ring at ${lat}`);
  }
  const enter = crossing(ring[first - 1], ring[first], lat);
  const leave = crossing(ring[last], ring[last + 1], lat);
  return {
    north: closed([...ring.slice(0, first), enter, leave, ...ring.slice(last + 1)]),
    south: closed([enter, ...ring.slice(first, last + 1), leave]),
  };
}
