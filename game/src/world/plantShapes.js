// The plants and rocks of the isles, each as a detailed near model and a cheap far model.
import * as THREE from '../../vendor/three.module.min.js';
import { TAU, lerp } from '../core/mathTools.js';
import { MeshBuilder } from '../core/meshBuilder.js';

/** A folded, drooping leaf blade that starts at the origin and grows along +z. */
export function frond(length, width, droop, lift, segments = 4) {
  const position = [];
  const index = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const w = width * Math.sin(Math.PI * (0.12 + t * 0.86)) * 0.5;
    const y = lift * t - droop * t * t;
    const z = length * (t - 0.12 * t * t);
    position.push(-w, y - w * 0.45, z, 0, y, z, w, y - w * 0.45, z);
    if (i > 0) {
      const a = (i - 1) * 3;
      for (const k of [0, 1]) index.push(a + k, a + k + 3, a + k + 1, a + k + 1, a + k + 3, a + k + 4);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

function trunkCurve(b, height, lean, r, color, segments, sides) {
  let from = [0, -0.6, 0];
  for (let i = 1; i <= segments; i++) {
    const t = i / segments;
    const to = [lean * t * t, height * t, 0];
    b.beam(from, to, r * lerp(1.15, 0.62, t), color, { sides, sway: t * t * 0.1 });
    from = to;
  }
  return from;
}

function palm(detail) {
  const b = new MeshBuilder();
  const height = 8.6;
  const top = trunkCurve(b, height, 1.9, 0.24, '#a08a6a', detail ? 6 : 2, detail ? 7 : 3);
  if (detail) {
    // Leaf scars ring the trunk, and last year's leaves hang under the crown.
    for (let i = 1; i < 9; i++) {
      const t = i / 9;
      b.tube(0.27 * lerp(1.15, 0.7, t), 0.24 * lerp(1.1, 0.66, t), 0.09, i % 2 ? '#8a7355' : '#b39c78', { x: 1.9 * t * t, y: height * t, sides: 7, rz: -0.3 * t, sway: t * t * 0.1 });
    }
    for (let i = 0; i < 5; i++) b.add(frond(2.5, 0.6, 3.4, 0, 2), '#b59a5e', { x: top[0], y: top[1] - 0.15, ry: i * 1.3 + 0.4, sway: 0.1, dark: 0.3 });
    b.rock(0.42, '#7a8a48', { x: top[0], y: top[1] + 0.05, detail: 0, sway: 0.1 });
  }
  const leaf = frond(4.4, 1.15, 3.1, 1.3, detail ? 3 : 2);
  const count = detail ? 13 : 6;
  const greens = ['#5fa64a', '#4c9143', '#79b352', '#8fbb58'];
  for (let i = 0; i < count; i++) {
    b.add(leaf, greens[i % 4], { x: top[0], y: top[1], ry: (i / count) * TAU * 2.02 + (i % 2) * 0.2, rx: [0.3, -0.12, 0.08, -0.42][i % 4], sx: 1 - (i % 3) * 0.08, sz: 1 - (i % 4) * 0.07, sway: (p) => 0.1 + p.z * 0.05, dark: 0.3 });
  }
  if (detail) for (let i = 0; i < 4; i++) b.rock(0.22, '#8a5a2c', { x: top[0] + Math.cos(i * 1.6) * 0.3, y: top[1] - 0.25, z: Math.sin(i * 1.6) * 0.3, detail: 0 });
  return b.geometry();
}

function flameTree(detail) {
  const b = new MeshBuilder();
  b.beam([0, -0.6, 0], [0.3, 3.2, 0], 0.4, '#8a6a50', { sides: detail ? 6 : 3 });
  for (const [x, z] of [[-2.4, 0.6], [2.6, 0.9], [0.4, -2.4]]) b.beam([0.3, 3, 0], [x, 5.2, z], 0.22, '#8a6a50', { sides: detail ? 5 : 3 });
  const sway = (p, up) => 0.05 + up * 0.05;
  const d = detail ? 1 : 0;
  b.rock(2.9, '#ee4f26', { y: 6.2, sy: 0.42, detail: d, seed: 13, sway, dark: 0.35 });
  b.rock(2, '#ff7a30', { x: 2.6, y: 5.9, z: 0.9, sy: 0.46, detail: d, seed: 14, sway, dark: 0.3 });
  b.rock(2.1, '#f2622a', { x: -2.3, y: 5.8, z: -0.4, sy: 0.44, detail: d, seed: 15, sway, dark: 0.3 });
  return b.geometry();
}

function canopyTree(detail) {
  const b = new MeshBuilder();
  b.tube(0.55, 0.3, 7.5, '#6d5840', { y: -0.6, sides: detail ? 6 : 3 });
  if (detail) {
    for (let i = 0; i < 4; i++) b.beam([Math.cos(i * 1.7) * 1.1, -0.4, Math.sin(i * 1.7) * 1.1], [0, 1.9, 0], 0.2, '#6d5840', { sides: 4 });
  }
  const sway = (p, up) => 0.05 + up * 0.05;
  const d = detail ? 1 : 0;
  b.rock(2.9, '#4c8a45', { y: 8.3, sy: 0.66, detail: d, seed: 1, sway, dark: 0.45 });
  b.rock(2.2, '#64a04b', { x: 1.9, y: 9.8, z: 0.8, sy: 0.64, detail: d, seed: 2, sway, dark: 0.36 });
  b.rock(1.9, '#79ae54', { x: -1.7, y: 9.6, z: -0.9, sy: 0.68, detail: d, seed: 3, sway, dark: 0.36 });
  if (detail) {
    b.beam([0, 4.6, 0], [2.3, 7.2, -1.3], 0.16, '#6d5840', { sides: 5 });
    b.beam([0, 4, 0], [-2.2, 6.6, 1.5], 0.15, '#6d5840', { sides: 5 });
    b.rock(1.5, '#5a9648', { x: 2.7, y: 7.6, z: -1.6, sy: 0.66, seed: 2, sway, dark: 0.42 });
    b.rock(1.4, '#6ca650', { x: -2.6, y: 7.1, z: 1.7, sy: 0.68, seed: 3, sway, dark: 0.42 });
    b.rock(1.3, '#8abb5e', { x: 0.3, y: 10.9, z: -0.3, sy: 0.7, seed: 1, sway, dark: 0.3 });
  }
  return b.geometry();
}

function casuarina(detail) {
  const b = new MeshBuilder();
  b.tube(0.3, 0.12, 7, '#77614c', { y: -0.5, sides: detail ? 6 : 3 });
  if (detail) for (let i = 0; i < 6; i++) b.beam([0, 1 + i * 0.4, 0], [Math.cos(i * 2.2) * 1.3, 1.5 + i * 0.4, Math.sin(i * 2.2) * 1.3], 0.05, '#77614c', { sides: 3 });
  const layers = detail ? 6 : 2;
  for (let i = 0; i < layers; i++) {
    const t = i / layers;
    b.cone(2.1 * (1 - t * 0.76), detail ? 2.3 : 3.4, ['#4e8250', '#5d9058', '#6b9c60'][i % 3], { y: 1.8 + t * 6.6, x: Math.sin(i * 2) * 0.24, z: Math.cos(i * 2.7) * 0.2, ry: i, rx: Math.sin(i * 3) * 0.09, sides: detail ? 9 : 5, sway: (p, up) => t * 0.07 + up * 0.05, dark: 0.4 });
  }
  return b.geometry();
}

function mangroveTree(detail) {
  const b = new MeshBuilder();
  const roots = detail ? 8 : 4;
  for (let i = 0; i < roots; i++) {
    const a = (i / roots) * TAU;
    b.beam([Math.cos(a) * 1.7, -1.6, Math.sin(a) * 1.7], [Math.cos(a) * 0.9, 1.1, Math.sin(a) * 0.9], 0.1, '#7d6047', { sides: 3 });
    b.beam([Math.cos(a) * 0.9, 1.1, Math.sin(a) * 0.9], [0, 2, 0], 0.11, '#7d6047', { sides: 3 });
  }
  b.beam([0, 1.7, 0], [0.3, 4.6, 0.2], 0.22, '#7d6047', { sides: 5 });
  const sway = (p, up) => 0.03 + up * 0.04;
  const d = detail ? 1 : 0;
  b.rock(2.2, '#3d8a5c', { y: 5, sy: 0.55, detail: d, seed: 4, sway, dark: 0.4 });
  b.rock(1.5, '#57a368', { x: 1.3, y: 5.7, z: 0.6, sy: 0.6, detail: d, seed: 5, sway, dark: 0.35 });
  return b.geometry();
}

function banana(detail) {
  const b = new MeshBuilder();
  b.tube(0.2, 0.13, 1.7, '#9aa84e', { y: -0.2, sides: 5 });
  const leaf = frond(2.7, 0.95, 1.7, 1.9, detail ? 3 : 2);
  const count = detail ? 7 : 4;
  for (let i = 0; i < count; i++) b.add(leaf, i % 2 ? '#7cc04a' : '#5fae48', { y: 1.4, ry: (i / count) * TAU, rx: (i % 3) * 0.16 - 0.1, sway: (p) => p.z * 0.05, dark: 0.25 });
  return b.geometry();
}

function shrub(detail, leaf, flower) {
  const b = new MeshBuilder();
  const sway = (p, up) => up * 0.05;
  b.rock(1, leaf, { y: 0.45, sy: 0.75, detail: detail ? 1 : 0, seed: 6, sway, dark: 0.45 });
  if (detail) {
    b.rock(0.65, leaf, { x: 0.8, y: 0.3, z: 0.3, detail: 0, seed: 7, sway, dark: 0.45 });
    if (flower) for (let i = 0; i < 9; i++) b.ball(0.13, flower, { x: Math.cos(i * 2.4) * 0.8, y: 0.7 + Math.sin(i * 1.7) * 0.4, z: Math.sin(i * 2.4) * 0.8, detail: 4, sway: 0.04 });
  }
  return b.geometry();
}

function boulder(detail) {
  const b = new MeshBuilder();
  b.rock(1.2, '#98918a', { y: 0.2, sy: 0.85, sx: 1.1, rz: 0.18, detail: 0, seed: 8, dark: 0.35 });
  if (detail) {
    b.rock(0.95, '#a39a8e', { x: 0.55, y: 0.75, z: -0.3, sy: 0.7, rz: -0.3, detail: 0, seed: 17, dark: 0.3 });
    b.rock(0.6, '#87817d', { x: 1.25, y: 0, z: 0.5, detail: 0, seed: 9, dark: 0.35 });
    b.rock(0.36, '#8d8780', { x: -1.2, y: 0, z: 0.7, detail: 0, seed: 11, dark: 0.35 });
    b.rock(0.62, '#7f9a5a', { x: 0.45, y: 1.2, z: -0.35, sy: 0.24, detail: 0, seed: 6, dark: 0.2 });
    for (let i = 0; i < 4; i++) b.add(frond(0.7, 0.12, 0.3, 0.55, 2), '#7d9a50', { x: Math.cos(i) * 1.1, y: 0, z: Math.sin(i) * 1.1, ry: i * 1.7, sway: 0.02 });
  }
  return b.geometry();
}

/** A thicket of canes with feathery tops. */
function bamboo(detail) {
  const b = new MeshBuilder();
  const canes = detail ? 9 : 4;
  for (let i = 0; i < canes; i++) {
    const a = i * 2.4;
    const [x, z, h] = [Math.cos(a) * (0.2 + (i % 4) * 0.22), Math.sin(a) * (0.2 + (i % 4) * 0.22), 5.4 + (i % 4) * 1.1];
    const tip = [x * 2.6, h, z * 2.6];
    b.beam([x, -0.3, z], tip, 0.07, i % 2 ? '#9db35a' : '#86a04c', { sides: detail ? 5 : 3, sway: (p, up) => up * up * 0.12 });
    if (detail) for (let k = 1; k < 5; k++) b.beam([lerp(x, tip[0], k / 5) - 0.001, h * (k / 5) - 0.03, lerp(z, tip[2], k / 5)], [lerp(x, tip[0], k / 5), h * (k / 5) + 0.03, lerp(z, tip[2], k / 5)], 0.085, '#6f8a3e', { sides: 5, sway: (k / 5) ** 2 * 0.12 });
    const leaves = detail ? 6 : 3;
    for (let k = 0; k < leaves; k++) b.add(frond(1.7, 0.4, 1.2, 0.5, 2), ['#8fbb58', '#79a84e', '#a3c566'][k % 3], { x: lerp(x, tip[0], 0.96 - k * 0.07), y: h * (0.96 - k * 0.07), z: lerp(z, tip[2], 0.96 - k * 0.07), ry: k * 2.1 + i, sway: 0.13, dark: 0.2 });
  }
  return b.geometry();
}

/** A rain tree: a wide low parasol on forking limbs, good for one field's worth of shade. */
function rainTree(detail) {
  const b = new MeshBuilder();
  b.tube(0.62, 0.42, 2.7, '#7a624a', { y: -0.5, sides: detail ? 8 : 4 });
  const limbs = detail ? 6 : 3;
  for (let i = 0; i < limbs; i++) {
    const a = (i / limbs) * TAU;
    b.beam([0, 2, 0], [Math.cos(a) * 3, 5.1 + (i % 2) * 0.5, Math.sin(a) * 3], 0.2, '#7a624a', { sides: detail ? 5 : 3 });
  }
  const sway = (p, up) => 0.03 + up * 0.05;
  const lobes = detail ? 7 : 3;
  for (let i = 0; i < lobes; i++) {
    const a = (i / lobes) * TAU;
    b.rock(detail ? 2.1 : 2.9, ['#6f9f4e', '#5d8f48', '#83ad58'][i % 3], { x: Math.cos(a) * 3, y: 5.7 + (i % 3) * 0.3, z: Math.sin(a) * 3, sy: 0.4, ry: i, detail: detail ? 1 : 0, seed: 1 + (i % 3), sway, dark: 0.42 });
  }
  b.rock(2.7, '#8ab55c', { y: 6.5, sy: 0.4, detail: detail ? 1 : 0, seed: 2, sway, dark: 0.3 });
  return b.geometry();
}

/** A tree seen from across a bay: one crown on a stick. */
function distantTree(crown, color, height, squash) {
  const b = new MeshBuilder();
  b.tube(0.5, 0.35, height, '#6d5840', { y: -0.6, sides: 3 });
  b.rock(crown, color, { y: height + 0.9, sy: squash, detail: 0, seed: 21, sway: () => 0.08, dark: 0.4 });
  return b.geometry();
}

/** fronds: thin leaves that need both faces drawn. distant: a still cheaper shape for whole stands.
    trunk: collider radius (0 for none). near: distance the detailed model is used to. */
export const PLANTS = {
  palm: { make: palm, fronds: true, trunk: 0.35, near: 88, far: 1000 },
  canopy: { make: canopyTree, distant: () => distantTree(4, '#5fa04a', 7.6, 0.66), trunk: 0.6, near: 82, far: 1300 },
  flame: { make: flameTree, distant: () => distantTree(4, '#f2622a', 5.2, 0.36), trunk: 0.45, near: 90, far: 1200 },
  casuarina: { make: casuarina, trunk: 0.35, near: 85, far: 1000 },
  mangrove: { make: mangroveTree, distant: () => distantTree(2.9, '#479464', 4, 0.55), trunk: 0.8, near: 85, far: 800 },
  banana: { make: banana, fronds: true, trunk: 0, near: 65, far: 240 },
  shrub: { make: (d) => shrub(d, '#4d9a45', null), trunk: 0, near: 70, far: 280 },
  hibiscus: { make: (d) => shrub(d, '#4a9148', '#ff5d6e'), trunk: 0, near: 70, far: 260 },
  bamboo: { make: bamboo, fronds: true, trunk: 0.5, near: 75, far: 500 },
  rain: { make: rainTree, distant: () => distantTree(4.3, '#74a152', 5.2, 0.36), trunk: 0.62, near: 90, far: 1200 },
  boulder: { make: boulder, trunk: 1.1, near: 90, far: 600 },
};
