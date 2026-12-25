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

const SHUTTERS = ['#a8432f', '#2f6f86', '#4f7f55', '#8a5a3c', '#c98a2e', '#6a5a8a'];

/** A window with depth: dark reveal, warm pane set back, cross bars, sill, shutters and sometimes a flower box. */
function windowAt(b, x, y, z, turn, { shutter, lit, flowers }) {
  b.at(x, y, z, turn, () => {
    b.box(1.18, 1.18, 0.09, '#fff6e4', { y: -0.06, dark: 0 });
    b.box(0.96, 0.98, 0.1, '#4a3a34', { y: 0.04, dark: 0 });
    b.box(0.9, 0.92, 0.112, lit ? LAMP : '#6d8b98', { y: 0.07, dark: 0.35, glow: lit ? 1.1 : 0.12 });
    b.box(0.05, 0.94, 0.135, '#fff6e4', { y: 0.06, dark: 0 });
    b.box(0.92, 0.05, 0.135, '#fff6e4', { y: 0.5, dark: 0 });
    b.box(1.36, 0.08, 0.26, TIMBER, { y: -0.12, z: 0.08 });
    for (const s of [-1, 1]) {
      b.box(0.42, 1.14, 0.06, shutter, { x: s * 0.81, y: -0.04, z: 0.07, ry: s * -0.22, dark: 0.25 });
      for (const h of [0.2, 0.75]) b.box(0.34, 0.05, 0.09, shutter, { x: s * 0.81, y: h, z: 0.07, ry: s * -0.22, dark: 0.7 });
    }
    if (!flowers) return;
    b.box(1.05, 0.17, 0.22, '#a8602f', { y: -0.27, z: 0.17 });
    for (let i = 0; i < 5; i++) b.rock(0.13, i % 2 ? '#5d8a4c' : ['#ff8fa0', '#ffd45e', '#fff1dc'][i % 3], { x: i * 0.2 - 0.4, y: -0.05, z: 0.2, detail: 0, seed: 6 });
  });
}

/** Lines of cladding and a few sun-bleached or patched boards, so no wall is one flat colour. */
function weatherBoards(b, w, d, tall, wall, seed) {
  for (let y = 0.62; y < tall - 0.2; y += 0.62) {
    b.box(w + 0.05, 0.035, d + 0.05, wall, { y, dark: 0.55 });
  }
  for (let i = 0; i < 5; i++) {
    const side = (seed + i) % 4;
    const row = 0.14 + 0.62 * ((seed * (i + 3)) % Math.max(2, Math.floor(tall / 0.62)));
    const length = 0.7 + ((seed + i * 5) % 7) * 0.16;
    const slide = (((seed * (i + 1)) % 9) / 9 - 0.5) * 0.7;
    const tone = i % 2 ? '#fff6e4' : TIMBER;
    if (side < 2) b.box(0.03, 0.56, length, tone, { x: (side ? 1 : -1) * (w / 2 + 0.012), y: row, z: slide * d, dark: 0.1 });
    else b.box(length, 0.56, 0.03, tone, { x: slide * w, y: row, z: (side === 2 ? 1 : -1) * (d / 2 + 0.012), dark: 0.1 });
  }
}

/** Courses of tiles across both slopes, with the eaves finished by a pale board. */
function roofTiles(b, w, pitch, d, roof, y) {
  const slope = Math.atan2(pitch, w / 2);
  const length = Math.hypot(pitch, w / 2);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const t = (i + 0.06) / 4;
      b.box(length / 4 + 0.16, 0.07, d + 0.06, roof, { x: (s * w * (1 - t - 0.125)) / 2, y: y + pitch * (t + 0.125) - 0.02, rz: s * -slope + s * -0.05, dark: i % 2 ? 0.25 : 0 });
    }
    b.box(0.12, 0.2, d + 0.1, PALE, { x: (s * w) / 2, y: y - 0.12 });
  }
}

/** The triangle under the ridge: boards, a round attic window and a pair of barge boards. */
function gableEnds(b, w, pitch, d, wall, shutter, tall) {
  const slope = Math.atan2(pitch, (w + 1.5) / 2);
  const length = Math.hypot(pitch, (w + 1.5) / 2);
  for (const s of [-1, 1]) {
    const z = s * (d / 2 + 0.87);
    b.roof(w + 0.3, pitch * 0.82, 0.05, wall, { y: tall + 0.12, z, dark: 0.3 });
    b.tube(0.34, 0.34, 0.06, PALE, { y: tall + pitch * 0.34, z: z - (s > 0 ? 0.01 : -0.01), rx: (s * Math.PI) / 2, sides: 14 });
    b.tube(0.25, 0.25, 0.08, LAMP, { y: tall + pitch * 0.34, z: z - (s > 0 ? 0.01 : -0.01), rx: (s * Math.PI) / 2, sides: 14, glow: 1 });
    for (const a of [-1, 1]) b.box(length, 0.17, 0.07, PALE, { x: (a * (w + 1.5)) / 4, y: tall + pitch / 2 - 0.05, z: z + s * 0.03, rz: a * -slope, dark: 0 });
  }
}

function porch(b, w, d, roof, seed) {
  const [wide, deep] = [w * 0.92, 1.7];
  b.box(wide, 0.14, deep, '#b98a58', { y: -0.05, z: d / 2 + deep / 2, dark: 0 });
  for (const s of [-1, 1]) {
    b.beam([s * wide * 0.47, 0, d / 2 + deep - 0.12], [s * wide * 0.47, 2.36, d / 2 + deep - 0.12], 0.07, PALE, { sides: 5 });
    b.beam([s * wide * 0.47, 0.8, d / 2 + deep - 0.12], [s * 0.95, 0.8, d / 2 + deep - 0.12], 0.045, PALE, { sides: 4 });
    for (let i = 1; i < 4; i++) {
      const x = s * (0.95 + ((wide * 0.47 - 0.95) * i) / 4);
      b.beam([x, 0, d / 2 + deep - 0.12], [x, 0.8, d / 2 + deep - 0.12], 0.028, PALE, { sides: 4 });
    }
  }
  b.box(wide + 0.3, 0.09, deep + 0.35, roof, { y: 2.42, z: d / 2 + deep / 2 + 0.05, rx: 0.16, dark: 0 });
  // A bench or a row of pots beside the door.
  if (seed % 2) {
    b.box(1.3, 0.08, 0.42, TIMBER, { x: wide * 0.28, y: 0.44, z: d / 2 + 0.38 });
    for (const x of [-0.5, 0.5]) b.box(0.08, 0.44, 0.36, TIMBER, { x: wide * 0.28 + x, z: d / 2 + 0.38 });
  } else for (let i = 0; i < 3; i++) pottedPlant(b, wide * 0.2 + i * 0.52, 0.1, d / 2 + 0.4, seed + i);
}

function pottedPlant(b, x, y, z, seed) {
  b.tube(0.13, 0.19, 0.3, ['#c8553a', '#2f6f86', '#e9d6a8'][seed % 3], { x, y, z, sides: 9 });
  b.rock(0.25, '#5d8a4c', { x, y: y + 0.46, z, detail: 0, seed: 6, dark: 0.4 });
  if (seed % 2) for (let i = 0; i < 3; i++) b.rock(0.07, ['#ff8fa0', '#ffd45e'][seed % 2], { x: x + Math.cos(i * 2.1) * 0.18, y: y + 0.6, z: z + Math.sin(i * 2.1) * 0.18, detail: 0, dark: 0 });
}

/** Inside the hatch: lit shelves of jars, boxes and bottles behind the counter. */
function shopFront(b, w, d, color, seed) {
  const wide = w * 0.72;
  b.box(wide + 0.24, 1.7, 0.06, '#fff6e4', { y: 0.92, z: d / 2, dark: 0 });
  b.box(wide, 1.5, 0.1, '#6b4a36', { y: 1, z: d / 2, dark: 0.35, glow: 0.35 });
  const goods = ['#e4573d', '#7fd6c2', '#ffd45e', '#fff6e4', '#8a9fd0', '#7cc04a', '#d98aa0'];
  for (const [row, y] of [[0, 1.32], [1, 1.86]]) {
    b.box(wide - 0.1, 0.05, 0.2, '#c79257', { y, z: d / 2 + 0.06, dark: 0 });
    const count = Math.floor(wide / 0.4);
    for (let i = 0; i < count; i++) {
      const x = (i + 0.5) * (wide / count) - wide / 2;
      const kind = (seed + i * 3 + row) % 4;
      const tone = goods[(seed + i + row * 2) % 7];
      if (kind === 0) b.box(0.25, 0.26, 0.14, tone, { x, y: y + 0.05, z: d / 2 + 0.1 });
      else if (kind === 1) b.tube(0.09, 0.08, 0.3, tone, { x, y: y + 0.05, z: d / 2 + 0.1, sides: 7 });
      else if (kind === 2) b.ball(0.13, tone, { x, y: y + 0.17, z: d / 2 + 0.1, detail: 7 });
      else for (const k of [0, 1]) b.box(0.24, 0.1, 0.14, goods[(seed + i + k) % 7], { x, y: y + 0.05 + k * 0.11, z: d / 2 + 0.1 });
    }
  }
  b.box(w * 0.82, 0.07, 0.86, '#c79257', { y: 1.04, z: d / 2 + 0.37, dark: 0 });
}

/** A painted board on an iron arm: fish, loaf, cup or spanner. */
function hangingSign(b, x, y, z, color, seed) {
  b.beam([x - 0.1, y + 0.55, z], [x - 0.1, y + 0.55, z + 1.25], 0.035, '#3a4a55', { sides: 5 });
  b.box(0.07, 0.74, 0.86, '#fff6e4', { x: x - 0.1, y: y - 0.3, z: z + 0.78 });
  b.box(0.05, 0.84, 0.96, color, { x: x - 0.1, y: y - 0.35, z: z + 0.78 });
  for (const s of [-1, 1]) {
    const at = { x: x - 0.1 + s * 0.05, z: z + 0.78 };
    if (seed % 3 === 0) {
      b.ball(0.2, '#2f6f86', { ...at, y: y + 0.08, sx: 0.15, sy: 0.6, sz: 1.2, detail: 8 });
      b.cone(0.13, 0.17, '#2f6f86', { ...at, z: at.z - 0.34, y: y + 0.08, rx: Math.PI / 2, sx: 0.1, sides: 4 });
    } else if (seed % 3 === 1) b.ball(0.23, '#d9973f', { ...at, y: y + 0.06, sx: 0.15, sy: 0.62, detail: 8 });
    else {
      b.tube(0.17, 0.2, 0.28, '#2b8f8a', { ...at, y: y - 0.06, sides: 8 });
      b.torus(0.09, 0.03, '#2b8f8a', { ...at, z: at.z + 0.22, y: y + 0.08, ry: Math.PI / 2, segments: 10 });
    }
  }
}

/** Rough courses of stone, so a tall footing reads as masonry and not as a grey slab. */
function fieldStones(b, w, d, deep, seed) {
  const tones = ['#8f8578', '#b5a998', '#9c9184', '#c0b5a4'];
  for (let y = 0.12, row = 0; y < deep; y += 0.42, row++) {
    for (const s of [-1, 1]) {
      for (let x = -w / 2 + 0.4 + (row % 2) * 0.35; x < w / 2; x += 0.86) b.box(0.74, 0.34, 0.08, tones[Math.abs(row * 3 + Math.round(x * 5) + seed) % 4], { x, y: -y - 0.36, z: s * (d / 2 + 0.02) });
      for (let z = -d / 2 + 0.4 + (row % 2) * 0.35; z < d / 2; z += 0.86) b.box(0.08, 0.34, 0.74, tones[Math.abs(row + Math.round(z * 5) + seed) % 4], { x: s * (w / 2 + 0.02), y: -y - 0.36, z });
    }
  }
}

function rainBarrel(b, x, z) {
  b.tube(0.42, 0.42, 0.95, '#8a6a48', { x, y: -0.5, z, sides: 12 });
  for (const y of [-0.3, 0.2]) b.tube(0.44, 0.44, 0.06, '#4a525c', { x, y, z, sides: 12 });
  b.tube(0.37, 0.37, 0.02, '#4f8fa6', { x, y: 0.45, z, sides: 12 });
}

function woodPile(b, x, z) {
  for (let i = 0; i < 9; i++) b.tube(0.13, 0.13, 0.7, i % 2 ? '#a5764a' : '#8b6040', { x: x - 0.1 + 0.7, y: -0.32 + Math.floor(i / 3) * 0.24, z: z + (i % 3) * 0.27, rz: Math.PI / 2, sides: 6 });
}

/** Washing between two poles. */
export function laundry(site, x, z, turn, seed = 0) {
  const y = site.ground(x, z);
  site.b.at(x, y, z, turn, (b) => {
    for (const s of [-1, 1]) {
      b.beam([s * 2.4, -0.4, 0], [s * 2.4, 2.2, 0], 0.05, TIMBER, { sides: 5 });
      b.beam([s * 2.4, 2.1, -0.35], [s * 2.4, 2.1, 0.35], 0.035, TIMBER, { sides: 4 });
    }
    const cloth = ['#fff6e4', '#e4573d', '#7fd6c2', '#ffd45e', '#8a9fd0'];
    for (const line of [-0.3, 0.3]) {
      b.beam([-2.4, 2.1, line], [2.4, 2.1, line], 0.012, '#fff6e4', { sides: 3 });
      for (let i = 0; i < 5; i++) {
        const [w, h] = [0.5 + ((seed + i * 3) % 4) * 0.12, 0.6 + ((seed + i) % 3) * 0.28];
        b.box(w, h, 0.03, cloth[(seed + i + (line > 0 ? 2 : 0)) % 5], { x: i * 0.92 - 1.84, y: 2.08 - h, z: line, ry: Math.sin(seed + i) * 0.14, dark: 0.12 });
      }
    }
  });
  for (const s of [-1, 1]) site.world.collision.addPost(...Object.values(offset(x, z, turn, s * 2.4, 0)), 0.1);
  site.world.collision.keepClear(x, z, 3);
}

export function house(site, x, z, turn, o = {}) {
  const { w = 7, d = 6, h = 3.1, wall = WALLS[0], roof = ROOFS[0], stilts = 0.5, floors = 1, shop = null, doorway: aside = 0 } = o;
  const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([a, c]) => offset(x, z, turn, (a * w) / 2, (c * d) / 2));
  const low = Math.min(...corners.map((c) => site.ground(c.x, c.z)));
  const base = Math.max(...corners.map((c) => site.ground(c.x, c.z)), site.ground(x, z)) + stilts;
  const tall = h * floors;
  const seed = Math.abs(Math.round(x * 7 + z * 13));
  const shutter = SHUTTERS[seed % SHUTTERS.length];
  site.b.at(x, base, z, turn, (b) => {
    if (stilts > 1) {
      for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, -1], [0, 1]]) b.beam([(a * w) / 2.2, low - base - 3, (c * d) / 2.2], [(a * w) / 2.2, 0, (c * d) / 2.2], 0.16, TIMBER);
    } else {
      b.box(w + 0.3, base - low + 0.8, d + 0.3, '#a59a8c', { y: low - base - 0.8 });
      if (base - low > 0.9) fieldStones(b, w + 0.3, d + 0.3, base - low, seed);
    }
    b.box(w + 0.9, 0.18, d + 1.3, TIMBER, { y: -0.05, z: 0.2, dark: 0 });
    b.box(w, tall, d, wall, { y: 0.1, dark: 0.22 });
    weatherBoards(b, w, d, tall, wall, seed);
    for (const [a, c] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) b.box(0.2, tall, 0.2, TIMBER, { x: (a * w) / 2, y: 0.1, z: (c * d) / 2 });
    for (let f = 0; f < floors; f++) {
      const y = f * h + 1.15;
      if (f > 0) b.box(w + 0.2, 0.16, d + 0.2, TIMBER, { y: f * h });
      for (const s of [-1, 1]) {
        const lit = (seed + f * 2 + s) % 5 !== 0;
        for (const z of d > 5.6 ? [-d * 0.24, d * 0.24] : [0]) windowAt(b, (s * w) / 2, y, z, (s * Math.PI) / 2, { shutter, lit, flowers: (seed + f) % 3 === 0 });
        if (f > 0 || !shop) windowAt(b, s * w * 0.31, y, d / 2, 0, { shutter, lit, flowers: (seed + s) % 2 === 0 });
        windowAt(b, s * w * 0.25, y, -d / 2, Math.PI, { shutter, lit, flowers: false });
      }
    }
    if (shop) {
      shopFront(b, w, d, shop, seed);
      b.box(w * 0.78, 0.95, 0.7, shop, { y: 0.1, z: d / 2 + 0.35 });
      for (let i = 0; i < 6; i++) b.box((w * 0.86) / 6, 0.07, 1.7, i % 2 ? '#fff6e4' : shop, { x: (i - 2.5) * ((w * 0.86) / 6), y: 2.6, z: d / 2 + 0.8, rx: 0.26, dark: 0 });
      hangingSign(b, w * 0.5 + 0.1, 2.75, d / 2 + 0.2, shop, seed);
      for (let i = 0; i < 4; i++) b.ball(0.17, ['#f2a33a', '#7cc04a', '#e4573d', '#f7d27c'][i], { x: (i - 1.5) * w * 0.17, y: 1.18, z: d / 2 + 0.35, detail: 6 });
    } else {
      b.box(1.15, 2.15, 0.08, '#8c4b32', { y: 0.1, z: d / 2 });
      b.box(0.8, 0.5, 0.04, LAMP, { y: 1.5, z: d / 2 + 0.05, glow: 1 });
      b.ball(0.05, '#ffd45e', { x: 0.4, y: 1.15, z: d / 2 + 0.08, detail: 6 });
      if (seed % 3) porch(b, w, d, roof, seed);
      else b.box(1.5, 0.1, 1, roof, { y: 2.4, z: d / 2 + 0.45, rx: 0.2 });
    }
    if (seed % 4 === 0) rainBarrel(b, -w / 2 - 0.5, d * 0.3);
    if (seed % 3 === 1) woodPile(b, w / 2 + 0.42, -d * 0.12);
    // As many steps as it takes to reach the ground, on solid risers. A shop keeps its counter clear.
    const [doorway, broad] = shop ? [w * 0.5 - 0.55, 1.1] : [aside, 1.7];
    const start = d / 2 + (shop ? 0.95 : 1.75);
    for (let i = 0; i < 14; i++) {
      const foot = offset(x, z, turn, doorway, start + i * 0.34);
      const drop = base - site.ground(foot.x, foot.z);
      const top = 0.08 + i * 0.22;
      if (top > drop) break;
      b.box(broad, drop - top + 0.4, 0.36, i % 2 ? '#c9b993' : PALE, { x: doorway, y: -drop - 0.4, z: start + i * 0.34, dark: 0.3 });
    }
    const pitch = 1.5 + w * 0.12;
    b.roof(w + 1.5, pitch, d + 1.7, roof, { y: tall + 0.05 });
    roofTiles(b, w + 1.5, pitch, d + 1.7, roof, tall + 0.05);
    gableEnds(b, w, pitch, d, wall, shutter, tall);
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
