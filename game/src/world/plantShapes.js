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
  const top = trunkCurve(b, height, 1.5, 0.24, '#a08a6a', detail ? 5 : 2, detail ? 6 : 3);
  const leaf = frond(4.4, 1.15, 3.1, 1.3, detail ? 3 : 2);
  const count = detail ? 10 : 6;
  const greens = ['#5fae45', '#4c9a40', '#74bb4a'];
  for (let i = 0; i < count; i++) {
    b.add(leaf, greens[i % 3], { x: top[0], y: top[1], ry: (i / count) * TAU + (i % 2) * 0.2, rx: i % 2 ? 0.28 : -0.12, sway: (p) => 0.1 + p.z * 0.05, dark: 0.3 });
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
  b.rock(3.1, '#4f9345', { y: 8.4, sy: 0.68, detail: d, seed: 1, sway, dark: 0.42 });
  b.rock(2.3, '#66a84a', { x: 1.9, y: 9.9, z: 0.8, sy: 0.62, detail: d, seed: 2, sway, dark: 0.36 });
  b.rock(2, '#78b552', { x: -1.7, y: 9.6, z: -0.9, sy: 0.66, detail: d, seed: 3, sway, dark: 0.36 });
  return b.geometry();
}

function casuarina(detail) {
  const b = new MeshBuilder();
  b.tube(0.3, 0.12, 7, '#77614c', { y: -0.5, sides: detail ? 6 : 3 });
  const layers = detail ? 4 : 2;
  for (let i = 0; i < layers; i++) {
    const t = i / layers;
    b.cone(2.1 * (1 - t * 0.72), 3.4, i % 2 ? '#5d9058' : '#4e8250', { y: 1.8 + t * 6, x: Math.sin(i * 2) * 0.2, sides: detail ? 8 : 5, sway: (p, up) => t * 0.07 + up * 0.05, dark: 0.4 });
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
  b.rock(1.2, '#98918a', { y: 0.2, sy: 0.75, detail: detail ? 1 : 0, seed: 8, dark: 0.35 });
  if (detail) b.rock(0.6, '#87817d', { x: 1.2, y: 0, z: 0.5, detail: 0, seed: 9, dark: 0.35 });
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
  boulder: { make: boulder, trunk: 1.1, near: 90, far: 600 },
};
