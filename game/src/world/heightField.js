// A grid of heights: the one source of truth for the terrain mesh, physics, water depth and both maps.
import { clamp, lerp, smoothstep } from '../core/mathTools.js';
import { HALF_WORLD, WORLD_SIZE } from './regions.js';

export const CELL = 3;
export const GRID = WORLD_SIZE / CELL + 1;

export class HeightField {
  constructor(heightAt) {
    this.data = new Float32Array(GRID * GRID);
    for (let j = 0; j < GRID; j++) {
      const z = j * CELL - HALF_WORLD;
      for (let i = 0; i < GRID; i++) this.data[j * GRID + i] = heightAt(i * CELL - HALF_WORLD, z);
    }
  }

  at(i, j) {
    return this.data[clamp(j, 0, GRID - 1) * GRID + clamp(i, 0, GRID - 1)];
  }

  /** Height at a point, on exactly the triangles the terrain mesh draws. */
  sample(x, z) {
    const gx = clamp((x + HALF_WORLD) / CELL, 0, GRID - 1.001);
    const gz = clamp((z + HALF_WORLD) / CELL, 0, GRID - 1.001);
    const i = Math.floor(gx);
    const j = Math.floor(gz);
    const fx = gx - i;
    const fz = gz - j;
    const k = j * GRID + i;
    const b = this.data[k + 1];
    const c = this.data[k + GRID];
    if (fx + fz <= 1) {
      const a = this.data[k];
      return a + (b - a) * fx + (c - a) * fz;
    }
    const d = this.data[k + GRID + 1];
    return d + (c - d) * (1 - fx) + (b - d) * (1 - fz);
  }

  slope(x, z, reach = 2) {
    const dx = this.sample(x + reach, z) - this.sample(x - reach, z);
    const dz = this.sample(x, z + reach) - this.sample(x, z - reach);
    return Math.hypot(dx, dz) / (2 * reach);
  }

  normalInto(out, x, z, reach = 1.5) {
    out.set(this.sample(x - reach, z) - this.sample(x + reach, z), 2 * reach, this.sample(x, z - reach) - this.sample(x, z + reach));
    return out.normalize();
  }

  /** Visit every grid point within a radius: visit(index, x, z, distance). */
  forEachNear(x, z, radius, visit) {
    const i0 = clamp(Math.floor((x - radius + HALF_WORLD) / CELL), 0, GRID - 1);
    const i1 = clamp(Math.ceil((x + radius + HALF_WORLD) / CELL), 0, GRID - 1);
    const j0 = clamp(Math.floor((z - radius + HALF_WORLD) / CELL), 0, GRID - 1);
    const j1 = clamp(Math.ceil((z + radius + HALF_WORLD) / CELL), 0, GRID - 1);
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const px = i * CELL - HALF_WORLD;
        const pz = j * CELL - HALF_WORLD;
        const d = Math.hypot(px - x, pz - z);
        if (d <= radius) visit(j * GRID + i, px, pz, d);
      }
    }
  }

  flatten(x, z, inner, outer, y) {
    this.forEachNear(x, z, outer, (k, px, pz, d) => {
      this.data[k] = lerp(y, this.data[k], smoothstep(inner, outer, d));
    });
  }
}
