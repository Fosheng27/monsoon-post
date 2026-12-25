// Seeded randomness and smooth noise: the islands are the same on every visit.
export function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function latticeValue(ix, iz, seed) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Slope contributed by one lattice corner, from one of eight directions. */
function cornerSlope(hash, dx, dz) {
  const u = hash & 4 ? dx : dz;
  const v = hash & 4 ? dz : dx;
  return (hash & 1 ? -u : u) + (hash & 2 ? -v : v) * 0.6;
}

/** Smooth gradient noise, about -1..1. */
export function noise(x, z, seed = 1) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  const uz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  const a = cornerSlope(latticeValue(ix, iz, seed), fx, fz);
  const b = cornerSlope(latticeValue(ix + 1, iz, seed), fx - 1, fz);
  const c = cornerSlope(latticeValue(ix, iz + 1, seed), fx, fz - 1);
  const d = cornerSlope(latticeValue(ix + 1, iz + 1, seed), fx - 1, fz - 1);
  return (a + (b - a) * ux + (c - a + (a - b - c + d) * ux) * uz) * 1.35;
}

export function layeredNoise(x, z, octaves = 4, seed = 1) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += noise(x, z, seed + i * 17) * amp;
    norm += amp;
    amp *= 0.5;
    const nx = x * 1.6 + z * 1.2;
    z = z * 1.6 - x * 1.2;
    x = nx;
  }
  return sum / norm;
}

/** Sharp-crested noise in 0..1, for mountain ridges. */
export function ridgeNoise(x, z, octaves = 4, seed = 1) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    const n = 1 - Math.abs(noise(x, z, seed + i * 31));
    sum += n * n * amp;
    norm += amp;
    amp *= 0.5;
    x = x * 2.03 + 11.3;
    z = z * 2.03 - 7.7;
  }
  return sum / norm;
}
