// Parts every village is built from: stilt houses, shops, stalls, lamps, piers, crates and signs.
import * as THREE from '../../vendor/three.module.min.js';
import { MeshBuilder } from '../core/meshBuilder.js';
import { materials } from '../core/materials.js';

export const WALLS = ['#f6e7c8', '#8fc9bd', '#f2b38a', '#f7d27c', '#a9c7e6', '#eba0a0', '#fff6e4'];
export const ROOFS = ['#c8553a', '#a8432f', '#d9773f', '#4f7f86', '#8a5a3c'];
const TIMBER = '#7a5538';
const PALE = '#e9d6a8';
const LAMP = '#ffd27a';

/** Collects one place's geometry and colliders while it is being built. */
const BLOCK = 80;

/** Copy some triangles of a geometry into a new one that holds only the points they use. */
function pickTriangles(from, triangles) {
  const renumbered = new Map();
  const index = triangles.map((v) => {
    if (!renumbered.has(v)) renumbered.set(v, renumbered.size);
    return renumbered.get(v);
  });
  const g = new THREE.BufferGeometry();
  for (const [name, { array, itemSize }] of Object.entries(from.attributes)) {
    const kept = new Float32Array(renumbered.size * itemSize);
    for (const [old, now] of renumbered) for (let k = 0; k < itemSize; k++) kept[now * itemSize + k] = array[old * itemSize + k];
    g.setAttribute(name, new THREE.BufferAttribute(kept, itemSize));
  }
  g.setIndex(index);
  return g;
}

export class Site {
  constructor(world, name) {
    this.world = world;
    this.name = name;
    this.b = new MeshBuilder();
  }

  ground(x, z) {
    return this.world.collision.groundAt(x, z, 1e5);
  }

  /** Cut the site into blocks, so the camera and the shadow pass only draw the streets they can see. */
  finish(drawDistance = 1400, casts = true) {
    const whole = this.b.geometry();
    const { array: position } = whole.attributes.position;
    const blocks = new Map();
    const index = whole.index.array;
    for (let t = 0; t < index.length; t += 3) {
      const key = `${Math.floor(position[index[t] * 3] / BLOCK)}/${Math.floor(position[index[t] * 3 + 2] / BLOCK)}`;
      if (!blocks.has(key)) blocks.set(key, []);
      blocks.get(key).push(index[t], index[t + 1], index[t + 2]);
    }
    for (const triangles of blocks.values()) {
      const mesh = new THREE.Mesh(pickTriangles(whole, triangles), materials.solid);
      mesh.castShadow = casts;
      mesh.receiveShadow = true;
      mesh.geometry.computeBoundingSphere();
      this.world.scene.add(mesh);
      this.world.farHidden.push({ mesh, centre: mesh.geometry.boundingSphere.center, distance: drawDistance });
    }
  }
}

/** Turn local offsets into world ones for something facing `turn`. */
export const offset = (x, z, turn, side, ahead) => ({ x: x + Math.cos(turn) * side + Math.sin(turn) * ahead, z: z - Math.sin(turn) * side + Math.cos(turn) * ahead });

export function house(site, x, z, turn, o = {}) {
  const { w = 7, d = 6, h = 3.1, wall = WALLS[0], roof = ROOFS[0], stilts = 0.5, floors = 1, shop = null } = o;
  const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, c]) => offset(x, z, turn, (a * w) / 2, (c * d) / 2));
  const low = Math.min(...corners.map((c) => site.ground(c.x, c.z)));
  const base = Math.max(...corners.map((c) => site.ground(c.x, c.z)), site.ground(x, z)) + stilts;
  const tall = h * floors;
  site.b.at(x, base, z, turn, (b) => {
    if (stilts > 1) {
      for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1]]) b.beam([(a * w) / 2.2, low - base - 3, (c * d) / 2.2], [(a * w) / 2.2, 0, (c * d) / 2.2], 0.16, TIMBER);
    } else b.box(w + 0.3, base - low + 0.8, d + 0.3, '#a59a8c', { y: low - base - 0.8 });
    b.box(w + 0.9, 0.18, d + 1.3, TIMBER, { y: -0.05, z: 0.2, dark: 0 });
    b.box(w, tall, d, wall, { y: 0.1, dark: 0.22 });
    for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(0.2, tall, 0.2, TIMBER, { x: (a * w) / 2, y: 0.1, z: (c * d) / 2 });
    for (let f = 0; f < floors; f++) {
      const y = f * h + 1.15;
      if (f > 0) b.box(w + 0.2, 0.16, d + 0.2, TIMBER, { y: f * h });
      for (const s of [-1, 1]) {
        b.box(0.06, 1.05, 1.2, LAMP, { x: (s * w) / 2, y, glow: 1.1, dark: 0.3 });
        b.box(0.1, 1.2, 0.4, roof, { x: s * (w / 2 + 0.03), y: y - 0.07, z: 0.85 });
        b.box(0.1, 1.2, 0.4, roof, { x: s * (w / 2 + 0.03), y: y - 0.07, z: -0.85 });
        if (f > 0 || !shop) {
          b.box(1.05, 1.05, 0.06, LAMP, { x: s * w * 0.29, y, z: d / 2, glow: 1.1, dark: 0.3 });
          b.box(1.25, 0.1, 0.14, TIMBER, { x: s * w * 0.29, y: y - 0.1, z: d / 2 + 0.05 });
        }
        b.box(1.05, 1.05, 0.06, LAMP, { x: s * w * 0.25, y, z: -d / 2, glow: 1.1, dark: 0.3 });
      }
    }
    if (shop) {
      b.box(w * 0.72, 1.5, 0.08, '#3a2c28', { y: 1, z: d / 2 });
      b.box(w * 0.78, 0.95, 0.7, shop, { y: 0.1, z: d / 2 + 0.35 });
      for (let i = 0; i < 6; i++) b.box((w * 0.86) / 6, 0.07, 1.7, i % 2 ? '#fff6e4' : shop, { x: (i - 2.5) * ((w * 0.86) / 6), y: 2.6, z: d / 2 + 0.8, rx: 0.26, dark: 0 });
      for (let i = 0; i < 4; i++) b.ball(0.17, ['#f2a33a', '#7cc04a', '#e4573d', '#f7d27c'][i], { x: (i - 1.5) * w * 0.17, y: 1.18, z: d / 2 + 0.35, detail: 6 });
    } else {
      b.box(1.15, 2.15, 0.08, '#8c4b32', { y: 0.1, z: d / 2 });
      b.box(1.5, 0.1, 1, roof, { y: 2.4, z: d / 2 + 0.45, rx: 0.2 });
    }
    if (base - low > 0.3) for (let i = 0; i < 3; i++) b.box(1.5, 0.2, 0.42, PALE, { y: -0.2 - i * 0.22, z: d / 2 + 0.95 + i * 0.4 });
    const pitch = 1.5 + w * 0.12;
    b.roof(w + 1.5, pitch, d + 1.7, roof, { y: tall + 0.05 });
    b.box(0.22, 0.2, d + 1.9, PALE, { y: tall + pitch - 0.05 });
    for (const s of [-1, 1]) b.cone(0.16, 0.7, PALE, { y: tall + pitch, z: (s * (d + 1.7)) / 2, rx: s * 0.4, sides: 5 });
  });
  site.world.collision.addWall(x, z, w / 2 + 0.1, d / 2 + 0.1, turn, low - 1, base + tall + 1);
  site.world.collision.keepClear(x, z, Math.hypot(w, d) / 2 + 2);
  site.world.footprints.push({ x, z, turn, halfW: w / 2 + 1.9, halfD: d / 2 + 2.1, core: 0.62 });
  const front = offset(x, z, turn, 0, d / 2 + 1.4);
  site.world.lamps.push({ ...front, turn, halfW: shop ? 6 : 3.6, halfD: shop ? 5 : 3.2, power: shop ? 0.75 : 0.4 });
  return { x, z, y: base, turn };
}

export function stall(site, x, z, turn, color) {
  site.b.at(x, site.ground(x, z), z, turn, (b) => {
    for (const a of [-1, 1]) for (const c of [-1, 1]) b.beam([a * 1.4, -0.3, c * 0.9], [a * 1.4, c > 0 ? 2.2 : 2.6, c * 0.9], 0.05, TIMBER);
    for (let i = 0; i < 6; i++) b.box(0.55, 0.05, 2.5, i % 2 ? '#fff6e4' : color, { x: (i - 2.5) * 0.55, y: 2.38, rx: 0.19, dark: 0 });
    b.box(2.7, 0.9, 1, '#b98a58', { y: 0 });
    for (let i = 0; i < 9; i++) b.ball(0.15, ['#f2a33a', '#7cc04a', '#e4573d'][i % 3], { x: (i % 5) * 0.5 - 1, y: 1, z: i > 4 ? 0.25 : -0.2, detail: 6 });
  });
  site.world.collision.addWall(x, z, 1.4, 0.6, turn);
  site.world.footprints.push({ x, z, turn, halfW: 2, halfD: 1.5, core: 0.4 });
  site.world.collision.keepClear(x, z, 3);
}

export function lampPost(site, x, z, turn = 0) {
  site.b.at(x, site.ground(x, z), z, turn, (b) => {
    b.beam([0, -0.3, 0], [0, 4.1, 0], 0.07, '#3a4a55');
    b.beam([0, 4, 0], [0, 4.25, 0.9], 0.045, '#3a4a55');
    b.ball(0.24, '#ffdf9a', { y: 3.95, z: 0.9, glow: 2.2 });
    b.cone(0.3, 0.2, '#3a4a55', { y: 4.12, z: 0.9 });
  });
  site.world.collision.addPost(x, z, 0.12);
  const pool = offset(x, z, turn, 0, 2.6);
  site.world.lamps.push({ ...pool, turn, halfW: 11, halfD: 10, power: 1.45 });
  site.world.collision.keepClear(x, z, 1.5);
}

/** Paper lanterns on a sagging line between two points. */
export function lanternString(b, from, to, count, sag = 1.2) {
  const colors = ['#ff7d4d', '#ffd25e', '#7fd6c2', '#ff9fb0'];
  let last = from;
  for (let i = 1; i <= count; i++) {
    const t = i / count;
    const p = [0, 1, 2].map((k) => from[k] + (to[k] - from[k]) * t);
    p[1] -= sag * 4 * t * (1 - t);
    b.beam(last, p, 0.018, '#3a2c28', { sides: 3 });
    if (i < count) b.ball(0.2, colors[i % 4], { x: p[0], y: p[1] - 0.24, z: p[2], detail: 7, sy: 1.2, glow: 1.9 });
    last = p;
  }
}

export function crates(site, x, z, seed = 0) {
  const y = site.ground(x, z);
  const tones = ['#c79257', '#b67c44', '#d5a76c', '#6f9aa3'];
  for (let i = 0; i < 4; i++) {
    const s = 0.75 + ((seed + i * 3) % 4) * 0.13;
    const [cx, cz] = i === 3 ? [x, z] : [x + Math.cos(i * 2.1 + seed) * 0.85, z + Math.sin(i * 2.1 + seed) * 0.85];
    site.b.box(s, s, s, tones[(i + seed) % 4], { x: cx, y: i === 3 ? y + 0.86 : y - 0.05, z: cz, ry: seed + i });
  }
  site.world.collision.addPost(x, z, 1.25, y - 1, y + 1.6);
  site.world.footprints.push({ x, z, turn: 0, halfW: 2, halfD: 2, core: 0.45 });
  site.world.collision.keepClear(x, z, 2);
}

/** March from land toward the sea and return the waterline. */
export function findShore(field, x, z, dx, dz, level = 0.1) {
  const len = Math.hypot(dx, dz);
  [dx, dz] = [dx / len, dz / len];
  for (let t = 0; t < 420; t += 1) if (field.sample(x + dx * t, z + dz * t) < level) return { x: x + dx * t, z: z + dz * t, dx, dz, turn: Math.atan2(dx, dz) };
  return { x, z, dx, dz, turn: Math.atan2(dx, dz) };
}

/** A timber pier from the shore out to boat depth. Registers a dock the boat can be called to. */
export function pier(site, shore, { length = 34, width = 3, name = null, height = 1.25 } = {}) {
  const { collision, field, docks } = site.world;
  const start = 9;
  const total = length + start;
  const at = (t, side = 0) => offset(shore.x, shore.z, shore.turn, side, t - start);
  const mid = at(total / 2);
  site.b.at(mid.x, height, mid.z, shore.turn, (b) => {
    for (let t = 0; t < total; t += 0.72) b.box(width, 0.1, 0.62, t % 1.44 < 0.72 ? '#b98a58' : '#a87a4b', { y: -0.1, z: t - total / 2 + 0.36, dark: 0 });
    for (let t = 2; t < total; t += 5) {
      for (const s of [-1, 1]) {
        const p = at(t, (s * width) / 2);
        b.beam([(s * width) / 2, Math.min(-1.6, field.sample(p.x, p.z) - height - 1), t - total / 2], [(s * width) / 2, t % 10 < 5 ? 0.95 : 0.3, t - total / 2], 0.13, TIMBER);
      }
    }
    b.beam([width / 2, 0, total / 2 - 1], [width / 2, 2.6, total / 2 - 1], 0.07, TIMBER);
    b.ball(0.22, '#ffdf9a', { x: width / 2, y: 2.75, z: total / 2 - 1, glow: 2.2 });
  });
  collision.addDeck(mid.x, mid.z, width / 2 + 0.1, total / 2, shore.turn, height);
  collision.keepClear(shore.x, shore.z, 7);
  const berth = at(total - 5, width / 2 + 3);
  const stand = at(total - 5, 0);
  if (name) docks.push({ name, x: berth.x, z: berth.z, yaw: shore.turn, standX: stand.x, standZ: stand.z, headX: at(start, 0).x, headZ: at(start, 0).z });
  return { at, total, start };
}

/** A painted board with a place name on both sides. */
export function signBoard(site, x, z, turn, title, subtitle = '') {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = '#23446b';
  g.fillRect(0, 0, 512, 160);
  g.strokeStyle = '#ffd45e';
  g.lineWidth = 8;
  g.strokeRect(10, 10, 492, 140);
  g.fillStyle = '#fff6e4';
  g.textAlign = 'center';
  g.font = '700 58px Georgia, serif';
  g.fillText(title, 256, subtitle ? 82 : 100, 460);
  g.font = '30px Georgia, serif';
  g.fillStyle = '#ffd45e';
  g.fillText(subtitle, 256, 128, 460);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;
  const y = site.ground(x, z);
  const face = new THREE.Mesh(new THREE.BoxGeometry(3.6, 1.12, 0.1), new THREE.MeshLambertMaterial({ map }));
  face.position.set(x, y + 2.35, z);
  face.rotation.y = turn;
  face.castShadow = true;
  site.world.scene.add(face);
  site.world.farHidden.push({ mesh: face, centre: face.position, distance: 260 });
  site.b.at(x, y, z, turn, (b) => {
    for (const s of [-1.5, 1.5]) b.beam([s, -0.4, -0.08], [s, 3.05, -0.08], 0.08, TIMBER);
    b.roof(4.2, 0.4, 0.7, '#c8553a', { y: 2.95 });
  });
  site.world.collision.addWall(x, z, 1.6, 0.12, turn);
  site.world.collision.keepClear(x, z, 3);
}

/** A spot beside the road: sideways metres from the centre line (positive is the right-hand side). */
export function besideRoad(roads, x, z, sideways) {
  const { p } = roads.nearestAnywhere(x, z);
  return { x: p.x - p.dz * sideways, z: p.z + p.dx * sideways, turn: Math.atan2(p.dz * Math.sign(sideways), -p.dx * Math.sign(sideways)), road: p };
}
