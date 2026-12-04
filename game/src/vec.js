// Small geometry helpers shared by the flight model, the renderers and the map:
// lengths, clamping, angle steering along the shortest arc, and interpolation.

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export const lerp = (a, b, t) => a + (b - a) * t;

export const len = (x, y) => Math.hypot(x, y);

export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

/** The vector (x, y) shortened to `max` when it is longer. */
export function clampLen(x, y, max) {
  const l = Math.hypot(x, y);
  if (l <= max || l === 0) return [x, y];
  return [(x / l) * max, (y / l) * max];
}

/** The shortest-arc signed turn from angle `a` toward angle `b`, in (-PI, PI]. */
export function angleDelta(a, b) {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Angle `a` stepped up to `rate` radians toward angle `b`, along the shortest arc. */
export function steerAngle(a, b, rate) {
  const d = angleDelta(a, b);
  if (Math.abs(d) <= rate) return b;
  return a + Math.sign(d) * rate;
}
