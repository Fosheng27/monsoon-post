// Small maths helpers shared by every system.
export const TAU = Math.PI * 2;
export const clamp = (v, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, v) => {
  const t = clamp((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Frame-rate independent easing: how far to move toward a target this frame. */
export const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
export const wrapAngle = (a) => {
  a = (a + Math.PI) % TAU;
  return a < 0 ? a + Math.PI : a - Math.PI;
};
export const turnToward = (from, to, t) => from + wrapAngle(to - from) * t;
export const dist2d = (ax, az, bx, bz) => Math.hypot(ax - bx, az - bz);

/** Distance from a point to a segment on the ground, with the fraction along it. */
export function segmentDistance(px, pz, ax, az, bx, bz) {
  const dx = bx - ax;
  const dz = bz - az;
  const len2 = dx * dx + dz * dz || 1;
  const t = clamp(((px - ax) * dx + (pz - az) * dz) / len2);
  return { d: Math.hypot(px - ax - dx * t, pz - az - dz * t), t };
}
