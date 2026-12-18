// The sky over Beijing: local sidereal time, horizontal coordinates, and a view of a small
// patch of sky as you'd see it looking straight at it (zenith up). Used by the 北斗 / 南斗
// figures on the home page; the 28-lodge scroll shares the same sidereal time.

const deg = Math.PI / 180;
export const BEIJING = { lat: 39.9042, lon: 116.4074 };

/** local sidereal time in Beijing, degrees */
export function lst(t: number = Date.now()): number {
  const jd = t / 86400000 + 2440587.5;
  return (((280.46061837 + 360.98564736629 * (jd - 2451545) + BEIJING.lon) % 360) + 360) % 360;
}

type V = [number, number, number];
const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V): V => { const n = Math.hypot(...a) || 1; return [a[0] / n, a[1] / n, a[2] / n]; };

/** unit vector (east, north, up) of a star at RA/Dec (degrees) for sidereal time L */
export function horizontal(ra: number, dec: number, L: number): V {
  const H = (L - ra) * deg, d = dec * deg, p = BEIJING.lat * deg;
  return [
    -Math.cos(d) * Math.sin(H),
    Math.sin(d) * Math.cos(p) - Math.cos(d) * Math.cos(H) * Math.sin(p),
    Math.sin(d) * Math.sin(p) + Math.cos(d) * Math.cos(H) * Math.cos(p),
  ];
}

export type Projected = { x: number; y: number; alt: number };

/**
 * Gnomonic view of a group of stars, centred on the group and with the zenith up, as seen by
 * someone facing it. Returns x/y in radians (y up) and each star's altitude in degrees, plus a
 * sampled horizon line in the same frame (empty when the horizon is far out of view).
 */
export function view(stars: { ra: number; dec: number }[], L: number) {
  const vs = stars.map((s) => horizontal(s.ra, s.dec, L));
  const c = norm(vs.reduce<V>((acc, v) => [acc[0] + v[0], acc[1] + v[1], acc[2] + v[2]], [0, 0, 0]));
  let up: V = [-c[2] * c[0], -c[2] * c[1], 1 - c[2] * c[2]]; // zenith minus its component along c
  if (Math.hypot(...up) < 1e-4) up = [0, 1, 0]; // group at the zenith: keep north up
  up = norm(up);
  const right = cross(c, up);
  const project = (v: V) => { const z = dot(v, c); return { x: dot(v, right) / z, y: dot(v, up) / z, front: z > 0.05 }; };

  const points: Projected[] = vs.map((v) => { const p = project(v); return { x: p.x, y: p.y, alt: Math.asin(v[2]) / deg }; });

  // the horizon (altitude 0) on either side of the group's azimuth
  const az0 = Math.atan2(c[0], c[1]);
  const horizon: { x: number; y: number }[] = [];
  for (let a = -70; a <= 70; a += 5) {
    const az = az0 + a * deg;
    const p = project([Math.sin(az), Math.cos(az), 0]);
    if (p.front) horizon.push({ x: p.x, y: p.y });
  }
  return { points, horizon, centreAlt: Math.asin(c[2]) / deg };
}
