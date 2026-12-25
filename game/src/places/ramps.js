// Timber jump ramps on the main roads: a hump that throws a fast van into the air from either side.
import { materials } from '../core/materials.js';
import { MeshBuilder } from '../core/meshBuilder.js';

const HALF_WIDTH = 1.75;
const RUN = 5.6;
const HEIGHT = 1.35;
/** Road, and how many samples along it. The first one is the first a new courier meets. */
const SPOTS = [
  ['Tallow Lane', 44], ['Rice Road', 14], ['Rice Road', 62], ['Fern Road', 13], ['Fern Road', 57], ['Cloud Climb', 40], ['Cloud Climb', 122],
  ['Kite Descent', 64], ['Heron Road', 44], ['Amber Road', 30], ['Coast Road', 29], ['Coast Road', 62], ['Coast Road', 95], ['Coast Road', 161],
  ['Coast Road', 225], ['Heron Bridge', 9], ['Breakwater Road', 20], ['Valley Trail', 30], ['Valley Trail', 116], ['Valley Trail', 214],
  ['Long Grass Cut', 0.5], ['Kite Drop', 0.45], ['Buffalo Track', 0.5],
];

/** What anyone else needs to build one the same size. */
export const RAMP = { HALF_WIDTH, RUN, HEIGHT };

export function drawRamp(b, low, high, crest) {
  const width = HALF_WIDTH * 2;
  for (const [end, y] of [[-1, low], [1, high]]) {
    const rise = crest - y;
    const tilt = Math.atan2(rise, RUN) * end;
    const planks = 7;
    for (let i = 0; i < planks; i++) {
      const t = (i + 0.5) / planks;
      const z = end * RUN * (1 - t);
      b.box(width, 0.12, RUN / planks - 0.05, i % 2 ? '#fff1d2' : '#ee5a36', { y: y + rise * t - 0.1, z, rx: tilt, dark: 0 });
    }
    // Big arrows, so it reads as "drive here" from far away.
    for (const t of [0.35, 0.68]) {
      for (const s of [-1, 1]) b.box(1.15, 0.03, 0.26, '#1d2f45', { x: s * 0.42, y: y + rise * t + 0.05, z: end * RUN * (1 - t), rx: tilt, ry: s * end * -0.62, dark: 0 });
    }
    for (const s of [-1, 1]) {
      b.beam([s * HALF_WIDTH, y - 0.3, end * RUN], [s * HALF_WIDTH, crest - 0.1, 0], 0.09, '#7a5538');
      b.beam([s * (HALF_WIDTH + 0.15), y - 0.4, end * (RUN + 0.3)], [s * (HALF_WIDTH + 0.15), y + 2.6, end * (RUN + 0.3)], 0.055, '#fff1d2');
      b.box(0.05, 0.55, 0.8, s > 0 ? '#ffd45e' : '#2b8f8a', { x: s * (HALF_WIDTH + 0.15), y: y + 1.95, z: end * (RUN - 0.12), dark: 0 });
    }
  }
  for (const s of [-1, 0, 1]) b.beam([s * HALF_WIDTH * 0.9, Math.min(low, high) - 0.5, 0], [s * HALF_WIDTH * 0.9, crest - 0.1, 0], 0.1, '#7a5538');
}

/** Builds them all as one mesh, and leaves the list on the collision world where the van can find it. */
export function buildRamps(world) {
  const { roads, field, collision } = world;
  const b = new MeshBuilder();
  collision.ramps = SPOTS.map(([id, at]) => {
    const road = roads.roads.find((r) => r.id === id);
    const p = road.points[at < 1 ? Math.round(road.points.length * at) : at];
    const yaw = Math.atan2(p.dx, p.dz);
    const [low, mid, high] = [-RUN, 0, RUN].map((d) => field.sample(p.x + p.dx * d, p.z + p.dz * d) + 0.04);
    const crest = Math.max(mid, (low + high) / 2) + HEIGHT;
    for (const [end, y] of [[-1, low], [1, high]]) {
      collision.addDeck(p.x + p.dx * end * RUN * 0.5, p.z + p.dz * end * RUN * 0.5, HALF_WIDTH, RUN / 2, yaw, (y + crest) / 2, ((y - crest) / 2) * end);
    }
    b.at(p.x, 0, p.z, yaw, () => drawRamp(b, low, high, crest));
    // Room to land.
    for (const d of [-26, -18, -10, 0, 10, 18, 26]) collision.keepClear(p.x + p.dx * d, p.z + p.dz * d, 6.5);
    return { x: p.x, z: p.z, sin: p.dx, cos: p.dz, halfWidth: HALF_WIDTH, crest, road: id, index: road.points.indexOf(p) };
  });
  const mesh = b.mesh(materials.solid);
  mesh.receiveShadow = true;
  world.scene.add(mesh);
}
