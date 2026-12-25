// A new coat for the van: finds every painted vertex by its first colour, and lets a fresh one run from nose to tail.
import * as THREE from '../../vendor/three.module.min.js';

/** body, shadow lines, and the pale upper half. */
const COATS = {
  persimmon: ['#ee5a36', '#c04a2c', '#fff1d2'],
  lagoon: ['#12a99b', '#0b7f7c', '#fff6c9'],
  night: ['#2a3a8c', '#ffcf3f', '#dfe6ff'],
  gold: ['#ffc02e', '#d98a10', '#fff3c4'],
};
const SECONDS = 1;

export class VanPaint {
  constructor(meshes) {
    const first = COATS.persimmon.map((c) => new THREE.Color(c));
    this.parts = meshes.map((mesh) => {
      const { color, position } = mesh.geometry.attributes;
      const spots = [];
      for (let i = 0; i < color.count; i++) {
        const [r, g, b] = [color.getX(i), color.getY(i), color.getZ(i)];
        for (const [k, c] of first.entries()) {
          const shade = r / c.r;
          if (shade < 0.3 || shade > 1.6 || Math.abs(g / c.g - shade) > 0.012 || Math.abs(b / c.b - shade) > 0.012) continue;
          spots.push({ i, k, shade, z: position.getZ(i) });
          break;
        }
      }
      return { color, spots };
    });
    this.coat = 'persimmon';
    this.run = 1;
  }

  set(id, slowly = false) {
    if (id === this.coat || !COATS[id]) return;
    this.coat = id;
    this.run = slowly ? 0 : 0.999;
    if (!slowly) this.update(1);
  }

  update(dt) {
    if (this.run >= 1) return;
    this.run += dt / SECONDS;
    const line = 2.4 - this.run * 5;
    const coat = COATS[this.coat].map((c) => new THREE.Color(c));
    for (const { color, spots } of this.parts) {
      for (const { i, k, shade, z } of spots) if (this.run >= 1 || z > line) color.setXYZ(i, coat[k].r * shade, coat[k].g * shade, coat[k].b * shade);
      color.needsUpdate = true;
    }
  }
}
