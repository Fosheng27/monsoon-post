// What grows and stands beside the roads: field fences, dry-stone walls, hedges, bushes, rocks and hay.
import { seededRandom } from '../core/random.js';
import { regionMask } from '../world/islandShape.js';
import { Site } from './houseKit.js';

const TIMBER = '#8b6c4b';
const LEAVES = ['#5d8a4c', '#6f9a52', '#4f7d4d', '#7d9a50'];
const BLOOMS = ['#ff8fa0', '#ffd45e', '#fff1dc', '#d98ad0'];
const STONES = ['#98918a', '#87817d', '#a39a8e'];

function fence(site, a, b) {
  const y0 = site.ground(a.x, a.z);
  const y1 = site.ground(b.x, b.z);
  site.b.beam([a.x, y0 - 0.4, a.z], [a.x, y0 + 1.15, a.z], 0.085, TIMBER, { sides: 5 });
  for (const h of [0.5, 0.95]) site.b.beam([a.x, y0 + h, a.z], [b.x, y1 + h, b.z], 0.05, TIMBER, { sides: 4 });
}

function stoneWall(site, a, b, random) {
  const y0 = site.ground(a.x, a.z);
  const y1 = site.ground(b.x, b.z);
  for (let i = 0; i < 4; i++) {
    const t = (i + 0.5) / 4;
    site.b.rock(0.62, STONES[i % 3], { x: a.x + (b.x - a.x) * t, y: y0 + (y1 - y0) * t + 0.22, z: a.z + (b.z - a.z) * t, sy: 0.72 + random() * 0.2, ry: random() * 6, detail: 0, seed: 8 + (i % 2), dark: 0.4 });
  }
}

function hedge(site, a, b, random) {
  const y0 = site.ground(a.x, a.z);
  const y1 = site.ground(b.x, b.z);
  for (let i = 0; i < 2; i++) {
    const t = (i + 0.5) / 2;
    site.b.rock(1.15, LEAVES[(i + Math.floor(random() * 3)) % 4], { x: a.x + (b.x - a.x) * t, y: y0 + (y1 - y0) * t + 0.45, z: a.z + (b.z - a.z) * t, sy: 0.72, ry: random() * 6, detail: 0, seed: 6 + (i % 2), dark: 0.5 });
  }
}

function bush(site, x, z, random) {
  const y = site.ground(x, z);
  const size = 0.5 + random() * 0.65;
  const leaf = LEAVES[Math.floor(random() * 4)];
  site.b.rock(size, leaf, { x, y: y + size * 0.35, z, sy: 0.75, ry: random() * 6, detail: 0, seed: 6, dark: 0.5 });
  site.b.rock(size * 0.66, leaf, { x: x + size * 0.85, y: y + size * 0.22, z: z + size * 0.3, ry: random() * 6, detail: 0, seed: 7, dark: 0.5 });
  if (random() > 0.55) return;
  const bloom = BLOOMS[Math.floor(random() * 4)];
  for (let i = 0; i < 6; i++) site.b.rock(0.1, bloom, { x: x + Math.cos(i * 2.4) * size * 0.8, y: y + size * (0.55 + 0.3 * Math.sin(i * 1.7)), z: z + Math.sin(i * 2.4) * size * 0.8, detail: 0, dark: 0 });
}

function rocks(site, x, z, random) {
  const y = site.ground(x, z);
  const size = 0.3 + random() * 0.55;
  site.b.rock(size, STONES[Math.floor(random() * 3)], { x, y: y + size * 0.2, z, sy: 0.7, ry: random() * 6, detail: 0, seed: 8, dark: 0.4 });
  site.b.rock(size * 0.5, STONES[0], { x: x + size * 1.2, y: y + 0.05, z: z + 0.2, ry: random() * 6, detail: 0, seed: 9, dark: 0.4 });
}

function hayStack(site, x, z) {
  const y = site.ground(x, z);
  site.b.tube(1.25, 1.05, 1.3, '#cdb063', { x, y: y - 0.1, z, sides: 9, dark: 0.35 });
  site.b.cone(1.2, 1.1, '#d9bf74', { x, y: y + 1.15, z, sides: 9, dark: 0.2 });
  site.world.collision.addPost(x, z, 1.2, y - 1, y + 2);
  site.world.footprints.push({ x, z, turn: 0, halfW: 2, halfD: 2, core: 0.4 });
}

export function buildRoadside(world) {
  const { roads, field, collision } = world;
  const site = new Site(world, 'roadside');
  const random = seededRandom(515);
  const EDGES = [fence, stoneWall, hedge];
  for (const road of roads.roads) {
    if (road.foot) continue;
    for (const side of [-1, 1]) {
      let run = 0;
      let kind = null;
      let last = null;
      for (let i = 2; i < road.points.length - 2; i++) {
        const p = road.points[i];
        const reach = road.halfWidth + 4.6;
        const at = { x: p.x - p.dz * side * reach, z: p.z + p.dx * side * reach };
        const open = !p.bridge && field.sample(at.x, at.z) > 2 && field.slope(at.x, at.z, 3) < 0.32
          && collision.isClear(at.x, at.z, 1.2) && (roads.nearest(at.x, at.z)?.distance ?? 99) > reach - 0.8
          && regionMask('harbour', at.x, at.z, 0.8, 1) < 0.3 && regionMask('town', at.x, at.z, 0.5, 0.85) < 0.5;
        if (run === 0 && random() < 0.16) {
          run = 5 + Math.floor(random() * 7);
          kind = EDGES[regionMask('terraces', at.x, at.z) > 0.4 ? 1 : regionMask('jungle', at.x, at.z) > 0.4 ? 2 : Math.floor(random() * 2.4)];
        }
        if (run > 0 && open && last) {
          kind(site, last, at, random);
          const y = site.ground(at.x, at.z);
          collision.addWall((last.x + at.x) / 2, (last.z + at.z) / 2, 0.18, Math.hypot(at.x - last.x, at.z - last.z) / 2, Math.atan2(at.x - last.x, at.z - last.z), y - 2, y + 0.85);
          collision.keepClear(at.x, at.z, 0.9);
        }
        run = Math.max(0, run - 1);
        last = open ? at : null;
        dressVerge(site, p, road, side, random, open);
      }
    }
  }
  site.finish(260, false);
}

/** Loose things between the road and the fields. */
function dressVerge(site, p, road, side, random, open) {
  for (let i = 0; i < 2; i++) {
    const roll = random();
    const reach = road.halfWidth + 2.3 + random() * (i ? 14 : 1.4);
    const along = (random() - 0.5) * 4;
    const x = p.x - p.dz * side * reach + p.dx * along;
    const z = p.z + p.dx * side * reach + p.dz * along;
    if (!open || roll > 0.42 || !site.world.collision.isClear(x, z, 0.4) || (site.world.roads.nearest(x, z)?.distance ?? 99) < road.halfWidth + 1.8) continue;
    if (site.world.field.sample(x, z) < 1.6) continue;
    if (roll < 0.22) bush(site, x, z, random);
    else if (roll < 0.38) rocks(site, x, z, random);
    else if (i && reach > 11) hayStack(site, x, z);
  }
}
