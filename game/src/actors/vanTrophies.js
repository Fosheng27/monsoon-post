// What good couriers' vans wear: a pennant, twin chrome pipes, gold stripes. Shown as the stars come in.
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
    gold: part((b) => {
      for (const s of [-1, 1]) {
        b.box(0.02, 0.09, 3.1, '#ffcf3f', { x: s * 0.912, y: 0.72, z: -0.05, dark: 0, glow: 0.4 });
        b.box(0.02, 0.05, 2.7, '#ffcf3f', { x: s * 0.912, y: 0.86, z: -0.15, dark: 0, glow: 0.4 });
      }
      b.cone(0.12, 0.42, '#ffcf3f', { y: 1.02, z: 1.98, rx: Math.PI / 2, sides: 4, dark: 0 });
    }, materials.glossy),
  };
  const group = new THREE.Group();
  group.add(...Object.values(parts));
  body.add(group);
  return parts;
}
