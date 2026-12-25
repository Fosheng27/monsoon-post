// What good couriers' vans wear and carry: a pennant, chrome pipes, stars, gold trim, a spring, a magnet, an umbrella.
import * as THREE from '../../vendor/three.module.min.js';
import { materials } from '../core/materials.js';
import { MeshBuilder } from '../core/meshBuilder.js';

const part = (draw, material) => {
  const b = new MeshBuilder();
  draw(b);
  const m = b.mesh(material);
  m.visible = false;
  return m;
};

function star(b, x, y, z, size, side) {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    b.cone(size * 0.42, size, '#ffd45e', { x, y: y + Math.cos(a) * size * 0.25, z: z + Math.sin(a) * size * 0.25, rx: a * side, sides: 3, sx: 0.12, dark: 0, glow: -0.35 });
  }
}

export function createTrophies(body) {
  const parts = {
    flag: part((b) => {
      b.beam([-0.78, 1.9, -1.6], [-0.78, 3.7, -1.75], 0.02, '#dfe3e2', { sides: 5 });
      for (let i = 0; i < 5; i++) b.box(0.03, 0.42 - i * 0.07, 0.3, i % 2 ? '#fff6e4' : '#d8432f', { x: -0.78 + Math.sin(i * 1.3) * 0.05, y: 3.25 + i * 0.035, z: -1.9 - i * 0.28, ry: Math.sin(i * 1.3) * 0.2, dark: 0 });
    }, materials.solid),
    tank: part((b) => {
      for (const s of [-1, 1]) {
        b.beam([s * 0.99, 0.32, -0.5], [s * 0.99, 0.4, -1.95], 0.075, '#e9edec', { sides: 10 });
        b.beam([s * 0.99, 0.4, -1.95], [s * 1.02, 0.5, -2.2], 0.095, '#e9edec', { sides: 10 });
      }
      b.beam([-0.4, 2.42, -1.02], [0.4, 2.42, -1.02], 0.17, '#2f6fa3', { sides: 12 });
      for (const x of [-0.25, 0.25]) b.beam([x - 0.03, 2.42, -1.02], [x + 0.03, 2.42, -1.02], 0.18, '#ffd45e', { sides: 12 });
    }, materials.glossy),
    stars: part((b) => {
      for (const s of [-1, 1]) for (const [y, z, size] of [[0.82, 0.55, 0.26], [0.7, -0.35, 0.18], [0.9, -0.62, 0.13], [0.62, 0.05, 0.11], [0.92, 0.1, 0.1]]) star(b, s * 0.915, y - size * 0.4, z, size, s);
    }, materials.glossy),
    gold: part((b) => {
      for (const s of [-1, 1]) {
        b.box(0.02, 0.09, 3.1, '#fff6c9', { x: s * 0.912, y: 0.72, z: -0.05, dark: 0, glow: -0.3 });
        b.box(0.02, 0.05, 2.7, '#fff6c9', { x: s * 0.912, y: 0.86, z: -0.15, dark: 0, glow: -0.3 });
      }
      b.cone(0.12, 0.42, '#fff6c9', { y: 1.02, z: 1.98, rx: Math.PI / 2, sides: 4, dark: 0 });
    }, materials.glossy),
    spring: part((b) => {
      for (let k = 0; k < 5; k++) b.torus(0.34, 0.045, '#dfe3e2', { y: 0.12 + k * 0.07, rx: Math.PI / 2, segments: 14 });
      b.tube(0.4, 0.4, 0.05, '#d8432f', { y: 0.05, sides: 14 });
    }, materials.glossy),
    magnet: part((b) => {
      b.torus(0.26, 0.085, '#d8432f', { y: 1.34, z: 1.42, arc: Math.PI, rz: Math.PI, segments: 14 });
      for (const s of [-1, 1]) {
        b.tube(0.085, 0.085, 0.16, '#d8432f', { x: s * 0.26, y: 1.34, z: 1.42 });
        b.tube(0.088, 0.088, 0.12, '#eef2f2', { x: s * 0.26, y: 1.5, z: 1.42 });
      }
    }, materials.glossy),
    umbrella: part((b) => {
      b.beam([0, 2.2, -0.3], [0, 5, -0.3], 0.05, '#7a4526');
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const [x, z] = [Math.sin(a), Math.cos(a)];
        b.beam([0, 5, -0.3], [x * 2.5, 4.3, z * 2.5 - 0.3], 0.03, '#7a4526', { sides: 4 });
      }
      for (let i = 0; i < 8; i++) {
        const cloth = new THREE.ConeGeometry(2.62, 0.85, 2, 1, true, (i / 8) * Math.PI * 2, Math.PI / 4);
        b.add(cloth, i % 2 ? '#fff6e4' : '#d8432f', { y: 4.7, z: -0.3, dark: 0.1 });
      }
    }, materials.fronds),
  };
  const group = new THREE.Group();
  group.add(...Object.values(parts));
  body.add(group);
  return parts;
}
