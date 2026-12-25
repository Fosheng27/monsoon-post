// Seven lights, seven builders: each tower has its own body, but all share the same gallery and lamp room.
import * as THREE from '../../vendor/three.module.min.js';
import { TAU, lerp } from '../core/mathTools.js';

const WHITE = '#fff4de';
const IRON = '#3a3f49';
const STONE = '#a59a8c';
const LAMP = '#ffd27a';

/** Radius of a tower's wall at height t (0 to 1): broad foot, slim waist. */
const wall = (r, t) => r * lerp(1.28, 0.78, 1 - Math.max(0, 1 - t) ** 1.45);

function bands(b, r, height, count, colour, sides = 20) {
  for (let i = 0; i < count; i++) {
    const [t0, t1] = [i / count, (i + 1) / count];
    b.tube(wall(r, t0), wall(r, t1), height / count, colour(i), { y: 1 + t0 * height, sides, dark: 0.06 });
  }
}

/** A smooth painted band that winds up a tower; radius is a function of height, 0 to 1. */
function ribbon(radius, height, turns) {
  const steps = 120;
  const position = [];
  for (let i = 0; i < steps; i++) {
    const at = (k, up) => {
      const t = k / steps;
      const h = Math.min(1, t * 0.88 + up);
      return [Math.sin(t * TAU * turns) * radius(h), h * height, Math.cos(t * TAU * turns) * radius(h)];
    };
    const [a, b, c, d] = [at(i, 0), at(i + 1, 0), at(i, 0.1), at(i + 1, 0.1)];
    position.push(...a, ...b, ...c, ...c, ...b, ...d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.computeVertexNormals();
  return g;
}

const BODIES = {
  /** Old Tallow: red and white rounds with a lip at every change of colour. */
  tallow(b, r, height, stripe) {
    bands(b, r, height, 7, (i) => (i % 2 ? WHITE : stripe));
    for (let i = 1; i < 7; i++) b.tube(wall(r, i / 7) + 0.09, wall(r, i / 7) + 0.09, 0.16, '#f0dcb8', { y: 0.92 + (i / 7) * height, sides: 20, dark: 0 });
  },
  /** Cloudhook: fieldstone against the mountain wind, with four buttresses. */
  cloudhook(b, r, height, stripe) {
    bands(b, r, height, 9, (i) => (i > 6 ? stripe : ['#b5ada2', '#a39a90', '#beb6aa'][i % 3]), 9);
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.78;
      b.beam([Math.sin(a) * r * 2.3, -1, Math.cos(a) * r * 2.3], [Math.sin(a) * r * 0.95, height * 0.55, Math.cos(a) * r * 0.95], 0.5, '#948b80', { sides: 4 });
    }
    for (let i = 0; i < 26; i++) {
      const [a, t] = [i * 2.4, (i % 13) / 17];
      b.rock(0.42, i % 2 ? '#8c8479' : '#c9c1b5', { x: Math.sin(a) * wall(r, t), y: 1.4 + t * height, z: Math.cos(a) * wall(r, t), sy: 0.6, sz: 0.6, detail: 0, seed: 8 });
    }
  },
  /** Reedwick: an eight-sided timber tower on driven piles. */
  reedwick(b, r, height, stripe) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      b.beam([Math.sin(a) * r * 1.8, -4, Math.cos(a) * r * 1.8], [Math.sin(a) * r * 1.25, 2.2, Math.cos(a) * r * 1.25], 0.2, '#7a5538', { sides: 5 });
    }
    bands(b, r, height, 12, (i) => (i > 8 ? WHITE : i % 2 ? stripe : '#2b9c96'), 8);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * TAU;
      b.beam([Math.sin(a) * wall(r, 0), 1, Math.cos(a) * wall(r, 0)], [Math.sin(a) * wall(r, 1), 1 + height, Math.cos(a) * wall(r, 1)], 0.11, WHITE, { sides: 4 });
    }
  },
  /** Brasshand: harbour ironwork, an open lattice round a slim stair tube. */
  brasshand(b, r, height, stripe) {
    b.tube(r * 0.62, r * 0.55, height, WHITE, { y: 1, sides: 12 });
    const legs = 6;
    const at = (i, t) => [Math.sin((i / legs) * TAU) * wall(r, t) * lerp(1.5, 1.05, t), 1 + height * t, Math.cos((i / legs) * TAU) * wall(r, t) * lerp(1.5, 1.05, t)];
    for (let i = 0; i < legs; i++) {
      b.beam(at(i, -0.05), at(i, 1), 0.17, stripe, { sides: 5 });
      for (let k = 0; k < 5; k++) {
        b.beam(at(i, k / 5), at(i + 1, (k + 1) / 5), 0.055, IRON, { sides: 3 });
        b.beam(at(i + 1, k / 5), at(i, (k + 1) / 5), 0.055, IRON, { sides: 3 });
        b.beam(at(i, k / 5), at(i + 1, k / 5), 0.09, stripe, { sides: 4 });
      }
    }
  },
  /** Gull Tooth: white with a blue ribbon that winds all the way up. */
  gulltooth(b, r, height, stripe) {
    bands(b, r, height, 5, () => WHITE);
    b.add(ribbon((t) => wall(r, t) + 0.05, height, 2.6), stripe, { y: 1, dark: 0 });
  },
  /** Farewell: a rose-coloured cross-shaped tower, thickened like a lily stem. */
  farewell(b, r, height, stripe) {
    bands(b, r * 0.92, height, 6, (i) => (i === 2 || i === 3 ? stripe : WHITE));
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * TAU + 0.78;
      b.beam([Math.sin(a) * r * 1.35, -1, Math.cos(a) * r * 1.35], [Math.sin(a) * r * 0.85, height + 0.8, Math.cos(a) * r * 0.85], 0.42, stripe, { sides: 5 });
    }
  },
  /** The Stormwatch: a black-and-pale giant on a sea fort. */
  stormwatch(b, r, height, stripe) {
    b.tube(r * 2.6, r * 2.35, 5.5, '#8c8479', { y: -2.5, sides: 8, dark: 0.35 });
    for (let i = 0; i < 16; i++) b.box(1.5, 1.1, 0.9, '#a39a90', { x: Math.sin((i / 16) * TAU) * r * 2.2, y: 3, z: Math.cos((i / 16) * TAU) * r * 2.2, ry: (i / 16) * TAU });
    bands(b, r, height, 7, (i) => (i % 2 ? WHITE : stripe));
    for (const t of [0.29, 0.57, 0.86]) b.tube(wall(r, t) + 0.35, wall(r, t) + 0.35, 0.5, IRON, { y: 0.8 + t * height, sides: 20 });
  },
};

/** Gallery, railing, glazed lamp room and cap. Returns the height of the lamp. */
function drawLampRoom(b, r, top, stripe) {
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    b.beam([Math.sin(a) * r * 0.8, top - 1.1, Math.cos(a) * r * 0.8], [Math.sin(a) * r * 1.35, top + 0.05, Math.cos(a) * r * 1.35], 0.09, IRON, { sides: 4 });
    b.beam([Math.sin(a) * r * 1.38, top + 0.4, Math.cos(a) * r * 1.38], [Math.sin(a) * r * 1.38, top + 1.55, Math.cos(a) * r * 1.38], 0.045, IRON, { sides: 4 });
  }
  b.tube(r * 1.3, r * 1.46, 0.45, IRON, { y: top, sides: 20 });
  for (const y of [1, 1.55]) b.torus(r * 1.38, 0.055, IRON, { y: top + y, rx: Math.PI / 2 });
  b.tube(r * 0.78, r * 0.78, 0.7, WHITE, { y: top + 0.4, sides: 16 });
  b.tube(r * 0.4, r * 0.4, 2.1, '#ffe9b0', { y: top + 1.1, sides: 12, dark: 0, glow: 0.6 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    b.beam([Math.sin(a) * r * 0.74, top + 1, Math.cos(a) * r * 0.74], [Math.sin(a) * r * 0.74, top + 3.6, Math.cos(a) * r * 0.74], 0.065, IRON, { sides: 4 });
  }
  b.torus(r * 0.74, 0.05, IRON, { y: top + 2.3, rx: Math.PI / 2 });
  const cap = [[1.12, 0], [1.02, 0.18], [0.78, 0.75], [0.46, 1.25], [0.16, 1.5], [0.02, 1.95]].map(([x, y]) => new THREE.Vector2(x * r, y));
  b.add(new THREE.LatheGeometry(cap, 16), stripe, { y: top + 3.5, dark: 0.1 });
  b.ball(0.28, '#ffd45e', { y: top + 5.5, detail: 9 });
  b.beam([0, top + 5.5, 0], [0, top + 7, 0], 0.04, IRON, { sides: 4 });
  return top + 1.9;
}

export function drawTower(b, spec, height) {
  const r = height * 0.115;
  b.tube(r * 1.75, r * 1.5, 3.2, STONE, { y: -2, sides: 16, dark: 0.35 });
  BODIES[spec.id](b, r, height, spec.stripe);
  // Doorway with a stone arch, two steps and a lantern; windows climbing the stair.
  const face = r * 1.22;
  b.box(2.3, 3.1, 0.7, STONE, { y: 0.2, z: face });
  b.box(1.5, 2.5, 0.75, '#6b4430', { y: 0.6, z: face + 0.05 });
  for (const x of [-0.35, 0.35]) b.box(0.06, 2.4, 0.8, '#4f3022', { x, y: 0.65, z: face + 0.05 });
  b.box(2.7, 0.3, 1.5, spec.stripe, { y: 3.2, z: face + 0.35, rx: 0.14 });
  b.ball(0.2, '#ffdf9a', { x: 1.35, y: 2.6, z: face + 0.5, glow: 2, detail: 8 });
  for (let i = 0; i < 2; i++) b.box(2.4 + i * 0.5, 0.24, 0.6, '#c9c1b5', { y: 0.4 - i * 0.26, z: face + 0.55 + i * 0.45 });
  for (const [t, a] of [[0.3, 0.35], [0.5, 2.2], [0.5, -2], [0.72, 0.1]]) {
    const reach = wall(r, t);
    b.at(Math.sin(a) * reach, 1 + t * height, Math.cos(a) * reach, a, () => {
      b.box(1, 1.6, 0.24, '#f0dcb8', { y: -0.25, dark: 0 });
      b.box(0.66, 1.15, 0.32, LAMP, { glow: 1.2, dark: 0.3 });
      b.box(0.06, 1.15, 0.36, IRON, {});
    });
  }
  return drawLampRoom(b, r, height + 1, spec.stripe);
}

export function drawKeepersHut(b, spec) {
  b.box(4.2, 3.6, 3.6, '#fff4de', { y: -1.2 });
  for (let y = 0; y < 4; y++) b.box(4.26, 0.04, 3.66, '#d9c9a6', { y: 0.2 + y * 0.55, dark: 0 });
  b.roof(5.2, 1.6, 4.8, spec.stripe, { y: 2.4 });
  b.box(0.18, 0.16, 5, '#f0dcb8', { y: 3.95 });
  b.box(0.7, 1.7, 0.7, STONE, { x: 1.2, y: 2.7, z: -0.9 });
  b.box(1, 1.9, 0.1, '#6b4430', { x: -0.7, y: 0.1, z: 1.82 });
  b.box(1.15, 1.15, 0.1, '#fff', { x: 1.05, y: 0.7, z: 1.8 });
  b.box(0.9, 0.9, 0.14, LAMP, { x: 1.05, y: 0.82, z: 1.8, glow: 1.2 });
  b.box(1.7, 0.4, 0.5, '#7a5538', { x: 1.05, y: 0.2, z: 2.1 });
  for (let i = 0; i < 4; i++) b.rock(0.22, i % 2 ? '#ff8fa0' : '#5d8a4c', { x: 0.5 + i * 0.36, y: 0.65, z: 2.1, detail: 0, seed: 6 });
  // Oil drums and a coil of rope against the wall.
  for (let i = 0; i < 3; i++) b.tube(0.34, 0.34, 0.95, ['#2f6f86', '#c8553a', '#e0a83e'][i], { x: -2.6, y: 0, z: -1 + i * 0.8, sides: 10 });
  b.torus(0.4, 0.09, '#e9d6a8', { x: 2.3, y: 0.7, z: 0.8, ry: Math.PI / 2, segments: 14 });
}
