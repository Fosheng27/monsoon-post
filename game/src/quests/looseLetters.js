// Loose letters blow about on every road: rows to weave through, and arcs over the ramps. Each one feeds the boost.
import * as THREE from '../../vendor/three.module.min.js';
import { materials } from '../core/materials.js';
import { MeshBuilder } from '../core/meshBuilder.js';

const ROW = 6;
const SPACING = 2.5;
const EVERY = 27;
const SHOWN = 96;
const SIGHT = 190;
/** Seconds before the wind brings a row back. */
const RETURN = 80;

export function envelope() {
  const b = new MeshBuilder();
  b.box(1.15, 0.76, 0.1, '#fffaf0', { y: -0.38, dark: 0, glow: -0.55 });
  for (const s of [-1, 1]) {
    b.box(1.15, 0.1, 0.13, s > 0 ? '#e2412f' : '#2f7fd0', { y: s * 0.33 - 0.05, dark: 0, glow: -0.55 });
    for (const face of [-1, 1]) b.beam([0, -0.02, face * 0.07], [s * 0.5, 0.28, face * 0.07], 0.035, '#1d2f45', { sides: 4 });
  }
  b.ball(0.12, '#e2412f', { z: 0.06, sz: 0.4, detail: 8, glow: -0.5 });
  b.ball(0.12, '#e2412f', { z: -0.06, sz: 0.4, detail: 8, glow: -0.5 });
  return b.geometry();
}

export class LooseLetters {
  constructor(game) {
    this.game = game;
    this.rows = [];
    for (const road of game.roads.roads) if (!road.foot) this.layRoad(road);
    this.mesh = new THREE.InstancedMesh(envelope(), materials.solid, SHOWN);
    this.mesh.frustumCulled = false;
    this.mesh.count = 0;
    game.scene.add(this.mesh);
    this.pose = new THREE.Object3D();
  }

  layRoad(road) {
    const { points } = road;
    const ramps = this.game.collision.ramps.filter((r) => r.road === road.id);
    const span = ROW * SPACING;
    const starts = [];
    // Over every ramp, the letters hang along the flight, for both directions.
    for (const r of ramps) this.addRow(Array.from({ length: ROW }, (_, k) => {
      const d = (k - (ROW - 1) / 2) * 7;
      return { x: r.x + r.sin * d, z: r.z + r.cos * d, y: r.crest + 2.4 - (d / 17.5) ** 2 * 1.9 };
    }));
    for (let i = 14; i + span < points.length - 6; i += EVERY) starts.push(i);
    for (const [n, i] of starts.entries()) {
      if (ramps.some((r) => i < r.index + 9 && i + span > r.index - 9)) continue;
      const side = n % 2 ? 1 : -1;
      const width = Math.min(2.3, road.halfWidth - 1.1);
      this.addRow(Array.from({ length: ROW }, (_, k) => {
        const p = points[Math.round(i + k * SPACING)];
        const off = side * width * [-0.6, 0.35, 1, 0.55, -0.4, -1][k];
        return { x: p.x - p.dz * off, z: p.z + p.dx * off, y: (p.bridge ? p.y : this.game.field.sample(p.x, p.z)) + 1.25 };
      }));
    }
  }

  addRow(letters) {
    this.rows.push({ letters, x: letters[2].x, z: letters[2].z, taken: 0, wait: 0 });
  }

  reset() {
    for (const row of this.rows) this.refill(row);
  }

  /** On the water the letters float in long curls along the way to go; a new way brings new letters. */
  laySea(route) {
    this.rows = this.rows.filter((r) => !r.sea);
    let run = 0;
    let next = 55;
    for (let i = 1; i < route.length; i++) {
      const [a, b] = [route[i - 1], route[i]];
      const length = Math.hypot(b.x - a.x, b.z - a.z);
      while (next < run + length) {
        const [ux, uz] = [(b.x - a.x) / length, (b.z - a.z) / length];
        const way = next % 2 < 1 ? 1 : -1;
        this.addRow(Array.from({ length: ROW }, (_, k) => {
          const d = next - run + k * 9;
          const off = Math.sin(k * 1.1) * 3.6 * way;
          return { x: a.x + ux * d - uz * off, z: a.z + uz * d + ux * off, y: 1.5 };
        }));
        this.rows.at(-1).sea = true;
        next += 85;
      }
      run += length;
    }
  }

  refill(row) {
    row.taken = row.wait = 0;
    for (const l of row.letters) l.gone = false;
  }

  update(dt, playing) {
    const { game, mesh, pose } = this;
    const { van, body, time } = game;
    const pull = (game.rewards.has('magnet') ? 60 : 6) + (game.mode === 'boat' ? 14 : 0);
    const p = body.position;
    let shown = 0;
    if (game.mode === 'boat' && game.navigation.goal?.water && this.seaFor !== game.navigation.goal.name) {
      this.seaFor = game.navigation.goal.name;
      this.laySea(game.navigation.route);
    }
    for (const row of this.rows) {
      if (row.wait > 0) {
        row.wait -= dt;
        if (row.wait <= 0) this.refill(row);
      }
      const near = Math.hypot(row.x - p.x, row.z - p.z);
      if (near > SIGHT) continue;
      for (const l of row.letters) {
        if (l.gone) continue;
        if (playing && near < 45 && (l.x - p.x) ** 2 + (l.z - p.z) ** 2 < pull && Math.abs(l.y - p.y - 1.2) < 2.3 + pull / 20) {
          this.take(row, l, van);
          continue;
        }
        if (shown >= SHOWN) continue;
        pose.position.set(l.x, l.y + Math.sin(time * 2.4 + l.x) * 0.12, l.z);
        pose.rotation.set(0, time * 2.2 + l.z, 0.12);
        pose.updateMatrix();
        mesh.setMatrixAt(shown++, pose.matrix);
      }
    }
    mesh.count = shown;
    mesh.instanceMatrix.needsUpdate = true;
  }

  take(row, letter) {
    const { stunts, dust, journey } = this.game;
    letter.gone = true;
    row.taken++;
    row.wait = RETURN;
    for (let i = 0; i < 3; i++) dust.sparkle(letter);
    stunts.letter(row.taken);
    if (row.taken < ROW) return;
    journey.coins += 2;
    stunts.trick('Full row', 120, 0.08);
  }
}
