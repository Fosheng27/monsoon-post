// The mail van: a round-shouldered persimmon-and-cream microvan with an open cab, a roof rack and a horn on the door.
import * as THREE from '../../vendor/three.module.min.js';
import { materials } from '../core/materials.js';
import { MeshBuilder } from '../core/meshBuilder.js';

const RED = '#ee5a36';
const DEEP = '#c04a2c';
const CREAM = '#fff1d2';
const GLASS = '#24414f';
const CHROME = '#dfe3e2';
const RUBBER = '#26262b';
const SEAT = '#8f4f2b';

/** Extrude a side outline (z forward, y up) across the van's width with soft edges. round is the corner radius. */
function pressed(points, width, bevel = 0.09, round = 0) {
  const shape = new THREE.Shape();
  points.forEach(([z, y], i) => {
    if (!round) return i ? shape.lineTo(z, y) : shape.moveTo(z, y);
    const [az, ay] = points[(i + points.length - 1) % points.length];
    const [bz, by] = points[(i + 1) % points.length];
    const cut = (oz, oy) => {
      const len = Math.hypot(oz - z, oy - y);
      const r = Math.min(round, len * 0.45);
      return [z + ((oz - z) * r) / len, y + ((oy - y) * r) / len];
    };
    const from = cut(az, ay);
    if (i) shape.lineTo(...from);
    else shape.moveTo(...from);
    shape.quadraticCurveTo(z, y, ...cut(bz, by));
  });
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth: width - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 5 });
  return g.translate(0, 0, -(width - bevel * 2) / 2).rotateY(-Math.PI / 2);
}

function wheel() {
  const b = new MeshBuilder();
  b.tube(0.35, 0.35, 0.25, RUBBER, { rz: Math.PI / 2, x: 0.125, sides: 20, dark: 0 });
  b.tube(0.37, 0.37, 0.17, RUBBER, { rz: Math.PI / 2, x: 0.085, sides: 20, dark: 0 });
  // Tread blocks make the turning visible.
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    b.box(0.22, 0.03, 0.07, '#34343a', { y: Math.cos(a) * 0.36, z: Math.sin(a) * 0.36, rx: a, dark: 0 });
  }
  for (const s of [-1, 1]) {
    b.tube(0.225, 0.225, 0.02, CREAM, { rz: Math.PI / 2, x: s * 0.125 + 0.01, sides: 18, dark: 0 });
    b.ball(0.1, CHROME, { x: s * 0.13, sx: 0.5, detail: 10, dark: 0 });
    for (let i = 0; i < 5; i++) b.box(0.03, 0.07, 0.045, DEEP, { x: s * 0.125, y: Math.cos(i * 1.257) * 0.155 - 0.035, z: Math.sin(i * 1.257) * 0.155, dark: 0 });
  }
  return b.mesh(materials.solid);
}

function drawShell(b) {
  // Lower body, belt line, cargo box and the roof that floats over the cab on slim pillars.
  b.add(pressed([[-1.86, 0.4], [1.66, 0.4], [1.83, 0.56], [1.81, 1.0], [1.6, 1.16], [-1.88, 1.16]], 1.78, 0.13, 0.16), RED, { dark: 0.22 });
  b.add(pressed([[-1.82, 1.1], [0.02, 1.1], [0.02, 2.04], [-1.6, 2.04], [-1.8, 1.86]], 1.66, 0.11, 0.14), CREAM, { dark: 0.07 });
  b.add(pressed([[-1.5, 1.95], [1.02, 1.95], [1.12, 1.98], [0.9, 2.1], [-1.4, 2.1]], 1.66, 0.07, 0.1), CREAM, { dark: 0 });
  b.box(1.82, 0.045, 3.68, CREAM, { y: 1.1, z: 0.02, dark: 0 });
  b.box(1.5, 0.14, 3.2, '#2c2a30', { y: 0.32 });
  for (const s of [-1, 1]) {
    b.beam([s * 0.79, 1.14, 1.62], [s * 0.74, 1.98, 1.02], 0.042, CREAM, { sides: 6 });
    b.beam([s * 0.8, 1.14, 0.05], [s * 0.77, 1.98, 0.05], 0.05, CREAM, { sides: 6 });
    b.beam([s * 0.81, 1.16, 1.5], [s * 0.81, 1.16, 0.05], 0.03, CHROME, { sides: 5 });
    // Rear side window, door lines, handle and post horn.
    b.add(pressed([[-0.75, 1.32], [-0.18, 1.32], [-0.18, 1.8], [-0.75, 1.8]], 0.03, 0.01, 0.08), GLASS, { x: s * 0.835, dark: -0.5 });
    b.add(pressed([[-0.8, 1.27], [-0.13, 1.27], [-0.13, 1.85], [-0.8, 1.85]], 0.02, 0.008, 0.1), CHROME, { x: s * 0.826, dark: 0 });
    b.box(0.02, 0.56, 0.022, DEEP, { x: s * 0.892, y: 0.54, z: 0.04 });
    b.box(0.02, 0.56, 0.022, DEEP, { x: s * 0.892, y: 0.54, z: 1.02 });
    b.box(0.05, 0.035, 0.16, CHROME, { x: s * 0.905, y: 0.98, z: 0.2 });
    b.tube(0.22, 0.22, 0.02, '#fffaf0', { x: s * 0.845 + 0.01, y: 1.56, z: -1.28, rz: Math.PI / 2, sides: 18 });
    b.torus(0.085, 0.024, RED, { x: s * 0.865, y: 1.56, z: -1.3, ry: Math.PI / 2, segments: 14 });
    b.cone(0.06, 0.12, RED, { x: s * 0.865, y: 1.6, z: -1.2, rx: 1.9, sides: 8 });
    // Wing mirrors on curved arms.
    b.beam([s * 0.86, 1.16, 1.46], [s * 1.04, 1.36, 1.56], 0.016, CHROME, { sides: 5 });
    b.ball(0.095, RED, { x: s * 1.06, y: 1.4, z: 1.57, sz: 0.45, sy: 1.25, detail: 10 });
    b.box(0.13, 0.19, 0.012, '#a9c7d6', { x: s * 1.06, y: 1.305, z: 1.528, dark: 0 });
    // Arches, skirts and mud flaps.
    for (const z of [1.14, -1.12]) {
      b.torus(0.455, 0.07, DEEP, { x: s * 0.89, y: 0.38, z, ry: Math.PI / 2, arc: Math.PI, sides: 7 });
      b.tube(0.43, 0.43, 0.06, '#1f1c22', { x: s * 0.87 + 0.03, y: 0.39, z, rz: Math.PI / 2, sides: 18 });
    }
    b.box(0.2, 0.2, 0.02, RUBBER, { x: s * 0.76, y: 0.16, z: -1.62 });
    b.box(0.06, 0.09, 1.3, CREAM, { x: s * 0.89, y: 0.4 });
  }
}

function drawFace(b) {
  for (const s of [-1, 1]) {
    b.tube(0.19, 0.205, 0.08, CHROME, { x: s * 0.57, y: 0.82, z: 1.9, rx: Math.PI / 2, sides: 18 });
    b.ball(0.16, '#fff3b8', { x: s * 0.57, y: 0.82, z: 1.965, sz: 0.4, detail: 12, glow: 1.8, dark: 0 });
    b.ball(0.055, '#ffa62e', { x: s * 0.77, y: 0.63, z: 1.94, detail: 8, glow: 0.5 });
    b.box(0.13, 0.3, 0.05, '#9c1b22', { x: s * 0.74, y: 0.66, z: -1.99, glow: 0.9 });
    b.box(0.13, 0.08, 0.055, '#ffa62e', { x: s * 0.74, y: 0.97, z: -1.985, glow: 0.4 });
    b.box(0.1, 0.16, 0.12, CHROME, { x: s * 0.62, y: 0.36, z: 2.04 });
    b.box(0.1, 0.16, 0.12, CHROME, { x: s * 0.62, y: 0.36, z: -2.06 });
    b.beam([s * 0.12, 1.2, 1.64], [s * 0.5, 1.5, 1.4], 0.01, '#17181c', { sides: 4 });
  }
  // Grille, emblem, plates and rounded bumpers.
  for (let i = 0; i < 3; i++) b.box(0.56 - i * 0.08, 0.026, 0.03, CREAM, { y: 0.72 - i * 0.075, z: 2.0 });
  b.ball(0.1, '#ffd45e', { y: 0.91, z: 1.985, sz: 0.3, detail: 10 });
  b.cone(0.06, 0.1, RED, { y: 0.87, z: 2.02, rx: 0.1, sides: 4 });
  for (const z of [2.06, -2.08]) {
    b.beam([-0.82, 0.44, z], [0.82, 0.44, z], 0.07, CHROME, { sides: 8 });
    for (const s of [-1, 1]) {
      b.beam([s * 0.82, 0.44, z], [s * 0.93, 0.44, z - Math.sign(z) * 0.24], 0.066, CHROME, { sides: 8 });
      b.ball(0.07, CHROME, { x: s * 0.82, y: 0.44, z, detail: 8 });
    }
  }
  b.box(0.46, 0.13, 0.03, '#fffaf0', { y: 0.52, z: 2.11 });
  b.box(0.46, 0.13, 0.03, '#fffaf0', { y: 0.52, z: -2.14 });
  b.box(0.3, 0.05, 0.034, '#23446b', { y: 0.56, z: 2.112 });
  b.box(0.3, 0.05, 0.034, '#23446b', { y: 0.56, z: -2.142 });
  // The back door: window, spare wheel, handle.
  b.add(pressed([[1.36, -0.56], [1.8, -0.56], [1.8, 0.56], [1.36, 0.56]].map(([y, x]) => [x, y]), 0.03, 0.01, 0.09), GLASS, { z: -1.92, ry: Math.PI / 2, dark: -0.5 });
  b.box(0.02, 1.5, 0.03, '#d9c9a6', { y: 0.5, z: -1.985 });
  b.tube(0.3, 0.3, 0.17, RUBBER, { y: 0.92, z: -2.18, rx: Math.PI / 2, sides: 18, dark: 0 });
  b.tube(0.2, 0.17, 0.05, CREAM, { y: 0.92, z: -2.2, rx: -Math.PI / 2, sides: 16, dark: 0 });
  b.ball(0.06, RED, { y: 0.92, z: -2.25, sz: 0.4, detail: 8 });
}

/** What you see through the open windows: seats, dash, and a flower someone keeps there. */
function drawCab(b) {
  b.box(1.5, 0.05, 1.6, '#4a3c38', { y: 0.7, z: 0.82 });
  for (const s of [-1, 1]) {
    b.box(0.56, 0.16, 0.52, SEAT, { x: s * 0.4, y: 0.8, z: 0.42 });
    b.box(0.56, 0.62, 0.13, SEAT, { x: s * 0.4, y: 0.92, z: 0.16, rx: -0.12 });
  }
  b.box(1.5, 0.3, 0.3, '#f3e4c0', { y: 0.96, z: 1.42 });
  b.box(1.4, 0.04, 0.26, DEEP, { y: 1.26, z: 1.4 });
  for (const x of [-0.5, -0.34]) b.tube(0.055, 0.055, 0.02, '#fffaf0', { x, y: 1.18, z: 1.27, rx: -Math.PI / 2, sides: 10, glow: 0.8 });
  b.tube(0.035, 0.045, 0.1, '#7fd6c2', { x: 0.46, y: 1.3, z: 1.4, sides: 8 });
  for (let i = 0; i < 3; i++) b.ball(0.035, ['#ffd45e', '#ff8fa0', '#fff6e4'][i], { x: 0.43 + i * 0.03, y: 1.45 + (i % 2) * 0.03, z: 1.4, detail: 6 });
  b.beam([0, 1.9, 1.1], [0, 1.78, 1.12], 0.012, CHROME);
  b.box(0.26, 0.08, 0.02, '#a9c7d6', { y: 1.73, z: 1.12, dark: 0 });
}

function drawRack(b) {
  const wood = '#a8703f';
  const y = 2.3;
  for (const x of [-0.72, 0.72]) {
    b.beam([x, y, 0.86], [x, y, -1.5], 0.03, CHROME, { sides: 6 });
    b.beam([x, y + 0.14, 0.86], [x, y + 0.14, -1.5], 0.022, CHROME, { sides: 6 });
  }
  for (const z of [0.86, 0.27, -0.32, -0.91, -1.5]) {
    for (const x of [-0.72, 0.72]) b.beam([x, 2.08, z], [x, y + 0.14, z], 0.022, CHROME, { sides: 5 });
    b.box(1.44, 0.035, 0.12, wood, { y: y - 0.02, z });
  }
  b.beam([-0.72, y + 0.14, 0.86], [0.72, y + 0.14, 0.86], 0.022, CHROME, { sides: 6 });
  b.beam([-0.72, y + 0.14, -1.5], [0.72, y + 0.14, -1.5], 0.022, CHROME, { sides: 6 });
  // A rolled tarpaulin and a coil of rope live up there for good.
  b.beam([-0.6, y + 0.1, -1.36], [0.6, y + 0.1, -1.36], 0.1, '#4f7f86', { sides: 9 });
  for (const x of [-0.35, 0.35]) b.beam([x - 0.02, y + 0.1, -1.36], [x + 0.02, y + 0.1, -1.36], 0.108, '#e9d6a8', { sides: 9 });
  b.torus(0.15, 0.035, '#e9d6a8', { x: 0.45, y: y + 0.06, z: 0.62, rx: Math.PI / 2, segments: 14 });
}

function glassPanes() {
  const b = new MeshBuilder();
  const pane = (points) => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap((i) => points[i]), 3));
    g.computeVertexNormals();
    b.add(g, '#bfe6ef', { dark: 0 });
  };
  pane([[-0.77, 1.17, 1.6], [0.77, 1.17, 1.6], [0.72, 1.95, 1.04], [-0.72, 1.95, 1.04]]);
  const material = new THREE.MeshPhongMaterial({ color: '#d5f0f5', transparent: true, opacity: 0.2, side: THREE.DoubleSide, depthWrite: false, shininess: 90, specular: '#ffffff' });
  const mesh = new THREE.Mesh(b.geometry(), material);
  mesh.renderOrder = 2;
  return mesh;
}

function steeringWheel() {
  const b = new MeshBuilder();
  b.torus(0.17, 0.02, '#2c2320', { segments: 18 });
  b.box(0.32, 0.03, 0.02, '#6b5a4e', { y: -0.015 });
  b.ball(0.045, '#ffd45e', { sz: 0.5, detail: 8 });
  const mesh = b.mesh(materials.solid, { cast: false });
  mesh.rotation.order = 'YXZ';
  mesh.position.set(-0.42, 1.27, 1.14);
  mesh.rotation.x = -0.55;
  return mesh;
}

function brakeLamps() {
  const b = new MeshBuilder();
  for (const s of [-1, 1]) b.box(0.15, 0.32, 0.03, '#ff3a30', { x: s * 0.74, y: 0.65, z: -2.02, dark: 0 });
  b.box(0.4, 0.05, 0.03, '#ff3a30', { y: 1.9, z: -1.93, dark: 0 });
  const mesh = new THREE.Mesh(b.geometry(), new THREE.MeshBasicMaterial({ color: '#ff5040' }));
  mesh.visible = false;
  return mesh;
}

export const PARCEL_COLORS = ['#c79257', '#6fa8a2', '#d98e73', '#9a88bd'];

export function createVanModel() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);
  const b = new MeshBuilder();
  drawShell(b);
  drawFace(b);
  drawCab(b);
  drawRack(b);
  const shell = b.mesh(materials.glossy);
  body.add(shell);
  const [glass, wheelRing, brakes] = [glassPanes(), steeringWheel(), brakeLamps()];
  body.add(glass, wheelRing, brakes);

  const parcels = [0, 1, 2, 3].map((i) => {
    const p = new MeshBuilder();
    const [w, h, d] = [[0.62, 0.42, 0.6], [0.56, 0.56, 0.52], [0.66, 0.36, 0.56], [0.5, 0.46, 0.6]][i];
    p.box(w, h, d, PARCEL_COLORS[i]);
    p.box(w + 0.01, h + 0.01, 0.07, '#f7ead0');
    p.box(0.07, h + 0.012, d + 0.01, '#f7ead0');
    const m = p.mesh(materials.solid);
    m.position.set(i % 2 ? 0.33 : -0.33, 2.32, i < 2 ? 0.35 : -0.55);
    m.rotation.y = (i - 1.5) * 0.09;
    m.visible = false;
    body.add(m);
    return m;
  });
  const wheels = [[-0.77, 1.14], [0.77, 1.14], [-0.77, -1.12], [0.77, -1.12]].map(([x, z]) => {
    const steer = new THREE.Group();
    steer.position.set(x, 0.37, z);
    const spin = wheel();
    steer.add(spin);
    root.add(steer);
    return { steer, spin, x, z };
  });
  return { root, body, shell, wheels, parcels, wheelRing, brakes };
}
