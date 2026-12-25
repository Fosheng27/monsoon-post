// The courier's hats: one on the head, the rest in the garage.
import { materials } from '../core/materials.js';
import { MeshBuilder } from '../core/meshBuilder.js';
import { HATS } from './personModel.js';

const DRAW = {
  courier: (b) => HATS.courier(b, '#2f6fa3'),
  gullhood: (b) => HATS.gull(b, '#fdfdf8'),
  captain: (b) => {
    b.tube(0.215, 0.205, 0.07, '#1d2f45', { y: 0.235, z: -0.02, rx: -0.1, sides: 18 });
    b.tube(0.3, 0.25, 0.075, '#fffaf0', { y: 0.3, z: -0.03, rx: -0.12, sides: 20, dark: 0.1 });
    b.ball(0.29, '#fffaf0', { y: 0.33, z: -0.035, sy: 0.16, rx: -0.12 });
    b.ball(0.18, '#1d2f45', { y: 0.238, z: 0.16, sy: 0.1, sz: 0.8, rx: 0.2 });
    b.ball(0.055, '#ffd45e', { y: 0.3, z: 0.2, sz: 0.4, detail: 9, glow: -0.3 });
    b.beam([-0.17, 0.245, 0.13], [0.17, 0.245, 0.13], 0.014, '#ffd45e', { sides: 5 });
  },
  crown: (b) => {
    b.tube(0.225, 0.21, 0.1, '#ffcf3f', { y: 0.27, z: -0.02, sides: 18, glow: -0.25, dark: 0 });
    b.ball(0.2, '#b8324a', { y: 0.33, z: -0.02, sy: 0.6 });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      b.cone(0.055, 0.14, '#ffcf3f', { x: Math.sin(a) * 0.21, y: 0.36, z: Math.cos(a) * 0.21 - 0.02, sides: 4, glow: -0.25, dark: 0 });
      b.ball(0.026, i % 2 ? '#7fd6c2' : '#ff5a4a', { x: Math.sin(a) * 0.225, y: 0.315, z: Math.cos(a) * 0.225 - 0.02, detail: 6, glow: -0.3 });
    }
  },
};

export function createHats(head) {
  const hats = {};
  for (const id in DRAW) {
    const b = new MeshBuilder();
    DRAW[id](b);
    hats[id] = b.mesh(materials.solid);
    hats[id].visible = false;
    head.add(hats[id]);
  }
  return hats;
}
