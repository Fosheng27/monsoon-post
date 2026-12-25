// The Pelita Isles: seven regions, their landmarks, and the seven lighthouses. North is -z, one unit is a metre.
export const WORLD_SIZE = 2400;
export const HALF_WORLD = WORLD_SIZE / 2;

export const REGIONS = [
  { id: 'town', name: 'Port Semaya', kind: 'Fishing town', x: -545, z: 292, radius: 165, landmark: 'The Fishbone Tower', tint: '#ff9d6c' },
  { id: 'terraces', name: 'Thousand Steps', kind: 'Rice terraces', x: -430, z: -50, radius: 190, landmark: 'The Sky Wheel', tint: '#a6dc5a' },
  { id: 'jungle', name: 'The Green Hush', kind: 'Jungle', x: -350, z: -430, radius: 200, landmark: 'Grandmother Banyan', tint: '#4fae62' },
  { id: 'pass', name: 'Kite Saddle', kind: 'Mountain pass', x: 70, z: -275, radius: 150, landmark: 'The Wind Gate', tint: '#d3c3f0' },
  { id: 'mangroves', name: 'Stiltroot', kind: 'Mangroves', x: 540, z: -215, radius: 210, landmark: 'The Stone Heron', tint: '#6cc7b4' },
  { id: 'beach', name: 'Long Amber', kind: 'Beach', x: 320, z: 335, radius: 190, landmark: 'The Standing Ship', tint: '#ffd873' },
  { id: 'harbour', name: 'Ironheron Docks', kind: 'Harbour', x: 720, z: 610, radius: 170, landmark: 'Big Mantis', tint: '#ff7d62' },
];

/** Tall landmarks, one per region. They stand clear of the road and read from far away. */
export const LANDMARKS = [
  { id: 'fishbone', region: 'town', name: 'The Fishbone Tower', x: -520, z: 246, height: 54 },
  { id: 'skywheel', region: 'terraces', name: 'The Sky Wheel', x: -392, z: -92, height: 58 },
  { id: 'banyan', region: 'jungle', name: 'Grandmother Banyan', x: -330, z: -392, height: 78 },
  { id: 'windgate', region: 'pass', name: 'The Wind Gate', x: 70, z: -275, height: 52 },
  { id: 'heron', region: 'mangroves', name: 'The Stone Heron', x: 590, z: -190, height: 62 },
  { id: 'ship', region: 'beach', name: 'The Standing Ship', x: 300, z: 418, height: 70 },
  { id: 'mantis', region: 'harbour', name: 'Big Mantis', x: 768, z: 668, height: 66 },
];

/** oil: cans needed to relight it. reach: how a courier gets there. */
export const LIGHTHOUSES = [
  { id: 'tallow', name: 'Old Tallow Light', x: -742, z: 214, oil: 1, reach: 'road', stripe: '#d9483b' },
  { id: 'cloudhook', name: 'Cloudhook Light', x: 178, z: -392, oil: 1, reach: 'climb', stripe: '#6a55b8' },
  { id: 'reedwick', name: 'Reedwick Light', x: 690, z: -330, oil: 1, reach: 'boat or wade', stripe: '#1d8a86' },
  { id: 'brasshand', name: 'Brasshand Light', x: 872, z: 566, oil: 1, reach: 'road', stripe: '#e08a1e' },
  { id: 'gulltooth', name: 'Gull Tooth Light', x: -255, z: 850, oil: 2, reach: 'boat', stripe: '#2b6fb5' },
  { id: 'farewell', name: 'Farewell Light', x: 620, z: -845, oil: 2, reach: 'boat', stripe: '#b8437c' },
  { id: 'stormwatch', name: 'The Stormwatch', x: 1010, z: 80, oil: 0, reach: 'boat, after the other six', stripe: '#23304f', last: true },
];

export const lighthouseById = (id) => LIGHTHOUSES.find((l) => l.id === id);
export const regionById = (id) => REGIONS.find((r) => r.id === id);

export function regionAt(x, z) {
  let best = null;
  let bestScore = 1.15;
  for (const r of REGIONS) {
    const score = Math.hypot(x - r.x, z - r.z) / r.radius;
    if (score < bestScore) {
      bestScore = score;
      best = r;
    }
  }
  return best;
}
