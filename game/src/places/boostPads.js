// Glowing arrows on the long straight roads: drive over them and go.
import * as THREE from '../../vendor/three.module.min.js';
import { wrapAngle } from '../core/mathTools.js';
import { materials } from '../core/materials.js';
import { MeshBuilder } from '../core/meshBuilder.js';

const EVERY = 34;
const LANE = 1.9;
const HALF_LONG = 4.2;
const HALF_WIDE = 1.75;

function straightAhead(points, i, way) {
  const a = points[i];
  for (let k = 3; k <= 15; k += 3) {
    const b = points[i + k * way];
    if (!b || Math.abs(wrapAngle(Math.atan2(b.dx, b.dz) - Math.atan2(a.dx, a.dz))) > 0.5) return false;
  }
  return true;
}

export function buildBoostPads({ roads, field, collision, scene }) {
  const b = new MeshBuilder();
  const pads = [];
  for (const road of roads.roads) {
    if (road.dirt || road.foot || road.cut || !(road.halfWidth > 3)) continue;
    let last = -EVERY;
    for (let i = 12; i < road.points.length - 12; i++) {
      if (i - last < EVERY) continue;
      const p = road.points[i];
      if (collision.ramps.some((r) => r.road === road.id && Math.abs(r.index - i) < 11)) continue;
      const ways = [1, -1].filter((w) => straightAhead(road.points, i, w));
      if (!ways.length) continue;
      last = i;
      for (const way of ways) {
        const [sin, cos] = [p.dx * way, p.dz * way];
        const x = p.x - cos * LANE;
        const z = p.z + sin * LANE;
        pads.push({ x, z, sin, cos, cool: 0 });
        // Two bright posts, so the pad is seen long before its arrows are.
        for (const s of [-1, 1]) {
          const [px, pz] = [x + cos * s * 1.75, z - sin * s * 1.75];
          const foot = roads.deckHeight(px, pz) ?? field.sample(px, pz);
          b.beam([px, foot, pz], [px, foot + 1.15, pz], 0.06, '#1d2f45');
          b.ball(0.2, '#39e0d2', { x: px, y: foot + 1.3, z: pz, detail: 7, glow: -1.6, dark: 0 });
        }
        for (let k = 0; k < 3; k++) {
          const d = (k - 1) * 2.4;
          const [cx, cz] = [x + sin * d, z + cos * d];
          const height = (q) => roads.deckHeight(cx + sin * q, cz + cos * q) ?? field.sample(cx + sin * q, cz + cos * q);
          const tilt = -Math.atan2(height(1) - height(-1), 2);
          b.at(cx, height(0) + 0.19, cz, Math.atan2(sin, cos), () => {
            for (const s of [-1, 1]) b.box(1.95, 0.035, 0.95, k === 2 ? '#fff6c8' : '#39e0d2', { x: s * 0.68, rx: tilt, ry: s * 0.72, glow: -0.9, dark: 0 });
          });
        }
      }
    }
  }
  const mesh = b.mesh(materials.solid, { cast: false, receive: false });
  mesh.name = 'boost pads';
  scene.add(mesh);
  return pads;
}

/** The pad under this point, for something heading roughly its way. */
export function padUnder(pads, x, z, vx, vz) {
  return pads.find((p) => {
    const [dx, dz] = [x - p.x, z - p.z];
    if (Math.abs(dx) > 5 || Math.abs(dz) > 5) return false;
    return Math.abs(dx * p.sin + dz * p.cos) < HALF_LONG && Math.abs(dx * p.cos - dz * p.sin) < HALF_WIDE && vx * p.sin + vz * p.cos > 5;
  });
}
