// The mail van: a rounded little persimmon-and-cream microvan with a roof rack.
import * as THREE from '../../vendor/three.module.min.js';
import { materials } from '../core/materials.js';
import { MeshBuilder } from '../core/meshBuilder.js';

const RED = '#ee5a36';
const CREAM = '#fff1d2';
const GLASS = '#24414f';
const CHROME = '#dfe3e2';

/** Extrude a side outline (z forward, y up) across the van's width with soft edges. */
function pressed(points, width, bevel = 0.09) {
  const shape = new THREE.Shape();
  points.forEach(([z, y], i) => (i ? shape.lineTo(z, y) : shape.moveTo(z, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 6 });
  return g.translate(0, 0, -(width - bevel * 2) / 2).rotateY(-Math.PI / 2);
}

function wheel() {
  const b = new MeshBuilder();
  b.tube(0.37, 0.37, 0.25, '#26262b', { rz: Math.PI / 2, x: 0.125, sides: 18, dark: 0 });
  for (const x of [0.135, -0.135]) {
    b.tube(0.22, 0.22, 0.02, CREAM, { rz: Math.PI / 2, x: x + 0.01, sides: 14, dark: 0 });
    b.tube(0.08, 0.08, 0.03, CHROME, { rz: Math.PI / 2, x: x + 0.015, sides: 8, dark: 0 });
    for (let i = 0; i < 4; i++) b.box(0.012, 0.05, 0.05, '#c1b594', { x: x * 1.09, y: Math.sin(i * 1.57) * 0.15 - 0.025, z: Math.cos(i * 1.57) * 0.15 });
  }
  return b.mesh(materials.solid);
}

export const PARCEL_COLORS = ['#c79257', '#6fa8a2', '#d98e73', '#9a88bd'];

export function createVanModel() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const b = new MeshBuilder();
  b.add(pressed([[-1.82, 0.42], [1.72, 0.42], [1.86, 0.62], [1.84, 1.02], [1.7, 1.14], [-1.84, 1.14]], 1.72), RED, { dark: 0.2 });
  b.add(pressed([[-1.8, 1.12], [1.62, 1.12], [1.06, 1.94], [0.9, 2.02], [-1.62, 2.02], [-1.78, 1.9]], 1.62, 0.1), CREAM, { dark: 0.06 });
  b.box(1.74, 0.07, 3.56, CREAM, { y: 1.08, dark: 0 });
  for (const s of [-1, 1]) {
    const x = s * 0.845;
    b.add(pressed([[0.32, 1.24], [1.36, 1.24], [0.92, 1.82], [0.32, 1.82]], 0.03, 0.01), GLASS, { x, dark: -0.5 });
    b.box(0.03, 0.5, 0.82, GLASS, { x, y: 1.27, z: -0.28, dark: -0.5 });
    b.box(0.03, 0.62, 0.03, '#c04a2c', { x: s * 0.865, y: 0.5, z: 0.24 });
    b.box(0.03, 0.62, 0.03, '#c04a2c', { x: s * 0.865, y: 0.5, z: -0.76 });
    b.box(0.05, 0.04, 0.16, CHROME, { x: s * 0.88, y: 0.96, z: 0.42 });
    b.tube(0.21, 0.21, 0.02, CREAM, { x: s * 0.87, y: 1.55, z: -1.2, rz: Math.PI / 2, sides: 16 });
    b.beam([s * 0.884, 1.44, -1.2], [s * 0.884, 1.68, -1.2], 0.045, RED, { sides: 5 });
    b.cone(0.11, 0.09, '#23446b', { x: s * 0.884, y: 1.66, z: -1.2 });
    b.beam([s * 0.84, 1.24, 1.32], [s * 1.02, 1.36, 1.38], 0.02, CHROME);
    b.box(0.05, 0.18, 0.13, '#23446b', { x: s * 1.05, y: 1.3, z: 1.38 });
    b.torus(0.46, 0.075, '#c04a2c', { x: s * 0.86, y: 0.4, z: 1.14, ry: Math.PI / 2, arc: Math.PI, sides: 5 });
    b.torus(0.46, 0.075, '#c04a2c', { x: s * 0.86, y: 0.4, z: -1.12, ry: Math.PI / 2, arc: Math.PI, sides: 5 });
    for (const z of [1.14, -1.12]) b.tube(0.42, 0.42, 0.06, '#1f1c22', { x: s * 0.85 + 0.03, y: 0.4, z, rz: Math.PI / 2, sides: 16 });
    b.tube(0.175, 0.175, 0.07, CHROME, { x: s * 0.56, y: 0.82, z: 1.86, rx: Math.PI / 2, sides: 16 });
    b.tube(0.145, 0.145, 0.05, '#fff3b8', { x: s * 0.56, y: 0.82, z: 1.91, rx: Math.PI / 2, sides: 16, glow: 1.8 });
    b.box(0.12, 0.07, 0.04, '#ffa62e', { x: s * 0.72, y: 0.6, z: 1.92, glow: 0.5 });
    b.box(0.12, 0.27, 0.05, '#d3222a', { x: s * 0.72, y: 0.74, z: -1.92, glow: 1.2 });
  }
  b.box(1.36, 0.58, 0.04, GLASS, { y: 1.3, z: 1.52, rx: -0.6, dark: -0.6 });
  b.beam([-0.5, 1.32, 1.56], [-0.1, 1.55, 1.42], 0.012, '#17181c');
  b.beam([0.15, 1.32, 1.56], [0.55, 1.55, 1.42], 0.012, '#17181c');
  b.box(1.1, 0.42, 0.04, GLASS, { y: 1.4, z: -1.88, dark: -0.5 });
  b.box(1.78, 0.14, 0.14, CHROME, { y: 0.42, z: 1.92 });
  b.box(1.78, 0.14, 0.14, CHROME, { y: 0.42, z: -1.92 });
  b.box(0.5, 0.15, 0.03, CREAM, { y: 0.6, z: 1.945 });
  b.box(0.42, 0.13, 0.03, '#fff', { y: 0.6, z: -1.945 });
  b.cone(0.15, 0.13, '#ffd45e', { y: 0.86, z: 1.86, rx: Math.PI / 2, sides: 4 });
  b.box(1.5, 0.14, 3.2, '#2c2a30', { y: 0.32 });
  for (const x of [-0.68, 0.68]) b.beam([x, 2.18, 0.85], [x, 2.18, -1.55], 0.028, '#8a5a34');
  for (const z of [0.85, 0.05, -0.75, -1.55]) {
    b.beam([-0.68, 2.18, z], [0.68, 2.18, z], 0.024, '#8a5a34');
    for (const x of [-0.68, 0.68]) b.beam([x, 2, z], [x, 2.18, z], 0.024, '#8a5a34');
  }
  b.torus(0.27, 0.09, '#26262b', { y: 0.86, z: -1.99 });
  b.tube(0.17, 0.17, 0.05, CREAM, { y: 0.86, z: -2.04, rx: Math.PI / 2, sides: 12 });
  body.add(b.mesh(materials.glossy));

  const parcels = [0, 1, 2, 3].map((i) => {
    const p = new MeshBuilder();
    const [w, h, d] = [[0.62, 0.42, 0.6], [0.56, 0.56, 0.52], [0.66, 0.36, 0.56], [0.5, 0.46, 0.6]][i];
    p.box(w, h, d, PARCEL_COLORS[i]);
    p.box(w + 0.01, h + 0.01, 0.07, '#f7ead0');
    p.box(0.07, h + 0.012, d + 0.01, '#f7ead0');
    const m = p.mesh(materials.solid);
    m.position.set(i % 2 ? 0.33 : -0.33, 2.2, i < 2 ? 0.35 : -0.55);
    m.rotation.y = (i - 1.5) * 0.09;
    m.visible = false;
    body.add(m);
    return m;
  });
  const wheels = [[-0.76, 1.14], [0.76, 1.14], [-0.76, -1.12], [0.76, -1.12]].map(([x, z]) => {
    const steer = new THREE.Group();
    steer.position.set(x, 0.37, z);
    const spin = wheel();
    steer.add(spin);
    root.add(steer);
    return { steer, spin, x, z };
  });
  return { root, body, wheels, parcels };
}
