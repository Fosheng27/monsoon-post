// Decides what every patch of ground is: its colour, how wet it is and how much grass grows. The maps reuse this paint.
import * as THREE from '../../vendor/three.module.min.js';
import { clamp, lerp, smoothstep } from '../core/mathTools.js';
import { layeredNoise, noise } from '../core/random.js';
import { CELL, GRID } from './heightField.js';
import { regionMask } from './islandShape.js';
import { HALF_WORLD } from './regions.js';

const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const PAINT = Object.fromEntries(Object.entries({
  seabed: '#c9bd8a', deepbed: '#3f7f86', sand: '#f2d89c', wetSand: '#d3b37a', meadow: '#86b84a', dryMeadow: '#b8bf58', forest: '#4c8f42',
  jungle: '#2f7440', rock: '#8f8a86', highRock: '#b3a9ab', heath: '#a3a860', paddy: '#9bd24f', paddyGold: '#d9cf5a', paddyWater: '#6fa9a4',
  mud: '#7a6a4c', mangroveGrass: '#6f9a55', townEarth: '#d8b98a', dock: '#b9b2a4', road: '#5d5b60', dirtRoad: '#b58a5a', verge: '#c4a06b',
}).map(([k, v]) => [k, rgb(v)]));

const mixInto = (out, paint, t) => {
  if (t <= 0) return;
  t = t > 1 ? 1 : t;
  for (let i = 0; i < 3; i++) out[i] = lerp(out[i], paint[i], t);
};

/** Fills out[0..2] with colour and returns { wet, grass } in out[3], out[4]. */
function paintPoint(out, x, z, h, slope) {
  const n = layeredNoise(x / 70, z / 70, 3, 101);
  const fine = noise(x / 13, z / 13, 103);
  out[3] = 0;
  out[4] = 0;
  if (h < 0.35) {
    out[0] = PAINT.seabed[0]; out[1] = PAINT.seabed[1]; out[2] = PAINT.seabed[2];
    mixInto(out, PAINT.deepbed, smoothstep(-0.6, -7, h) );
    mixInto(out, PAINT.wetSand, smoothstep(-0.8, 0.2, h) * 0.7);
    mixInto(out, PAINT.mud, regionMask('mangroves', x, z) * 0.8);
    return;
  }
  out[0] = PAINT.meadow[0]; out[1] = PAINT.meadow[1]; out[2] = PAINT.meadow[2];
  mixInto(out, PAINT.dryMeadow, smoothstep(0, 0.6, n) * 0.8);
  mixInto(out, PAINT.forest, smoothstep(0.1, -0.5, n) * 0.75);
  let grass = 0.75 + fine * 0.3;
  const jungle = regionMask('jungle', x, z, 0.5, 1.35);
  mixInto(out, PAINT.jungle, jungle * 0.9);
  mixInto(out, PAINT.heath, smoothstep(48, 95, h) * 0.85);
  const cliff = smoothstep(0.62, 0.95, slope + n * 0.12);
  mixInto(out, PAINT.rock, cliff);
  mixInto(out, PAINT.highRock, smoothstep(105, 165, h + n * 24));
  grass *= (1 - cliff) * (1 - smoothstep(110, 160, h));

  const terraces = regionMask('terraces', x, z, 0.62, 1.1);
  if (terraces > 0.05) {
    const level = Math.floor(h / 4.6 + 0.12);
    const plot = noise(x / 42, z / 42, 107) * 0.8 + ((level * 7) % 3) * 0.24 - 0.2;
    const flat = smoothstep(0.42, 0.16, slope);
    mixInto(out, plot > 0.32 ? PAINT.paddyGold : PAINT.paddy, terraces * flat * 0.95);
    const flooded = smoothstep(0.0, -0.03, plot) * flat * smoothstep(0.5, 0.8, terraces);
    mixInto(out, PAINT.paddyWater, flooded * 0.9);
    out[3] = flooded;
    grass = lerp(grass, 1 - flooded * 1.2, terraces);
  }
  const mangroves = regionMask('mangroves', x, z, 0.8, 1.15);
  mixInto(out, PAINT.mangroveGrass, mangroves * 0.8);
  mixInto(out, PAINT.mud, mangroves * smoothstep(1.3, 0.5, h));
  out[3] = Math.max(out[3], mangroves * smoothstep(0.75, 0.35, h) * 0.6);
  const town = regionMask('town', x, z, 0.35, 0.85);
  mixInto(out, PAINT.townEarth, town * smoothstep(-0.45, 0.35, fine + 0.15) * 0.85);
  const harbour = regionMask('harbour', x, z, 0.62, 0.95);
  mixInto(out, PAINT.dock, harbour * 0.92);
  grass *= (1 - harbour) * (1 - town * 0.7);
  const beach = regionMask('beach', x, z, 0.5, 1.1);
  const sandLine = 2.1 + n * 0.9 + beach * 2.6;
  const sand = smoothstep(sandLine + 0.7, sandLine - 0.5, h) * (1 - mangroves) * (1 - harbour * 0.9);
  mixInto(out, PAINT.sand, sand);
  mixInto(out, PAINT.wetSand, smoothstep(0.8, 0.35, h) * (1 - harbour));
  grass *= 1 - sand;
  const light = 1 + fine * 0.05 + n * 0.05;
  for (let i = 0; i < 3; i++) out[i] *= light;
  out[4] = clamp(grass);
}

export class GroundPaint {
  constructor(field, roads) {
    this.color = new Uint8Array(GRID * GRID * 4);
    this.traits = new Uint8Array(GRID * GRID * 4);
    const heights = new Uint16Array(GRID * GRID);
    const roadness = this.markRoads(field, roads);
    const out = [0, 0, 0, 0, 0];
    for (let j = 0; j < GRID; j++) {
      for (let i = 0; i < GRID; i++) {
        const k = j * GRID + i;
        const h = field.data[k];
        const slope = Math.hypot(field.at(i + 1, j) - field.at(i - 1, j), field.at(i, j + 1) - field.at(i, j - 1)) / (2 * CELL);
        paintPoint(out, i * CELL - HALF_WORLD, j * CELL - HALF_WORLD, h, slope);
        const [asphalt, verge] = [roadness.asphalt[k], roadness.verge[k]];
        if (verge > 0) mixInto(out, PAINT.verge, verge * 0.75);
        if (asphalt > 0) mixInto(out, roadness.dirt[k] ? PAINT.dirtRoad : PAINT.road, asphalt);
        for (let c = 0; c < 3; c++) this.color[k * 4 + c] = clamp(out[c], 0, 255);
        this.color[k * 4 + 3] = 255;
        this.traits[k * 4] = out[3] * (1 - verge) * 255;
        this.traits[k * 4 + 1] = out[4] * (1 - verge) * 255;
        this.traits[k * 4 + 3] = 255;
        heights[k] = THREE.DataUtils.toHalfFloat(h);
      }
    }
    this.colorTexture = this.texture(this.color, THREE.UnsignedByteType, THREE.RGBAFormat, true);
    this.colorTexture.colorSpace = THREE.SRGBColorSpace;
    this.traitTexture = this.texture(this.traits, THREE.UnsignedByteType, THREE.RGBAFormat, true);
    this.heightTexture = this.texture(heights, THREE.HalfFloatType, THREE.RedFormat, false);
  }

  markRoads(field, roads) {
    const asphalt = new Float32Array(GRID * GRID);
    const verge = new Float32Array(GRID * GRID);
    const dirt = new Uint8Array(GRID * GRID);
    for (const road of roads.roads) {
      for (const p of road.points) {
        if (p.bridge) continue;
        field.forEachNear(p.x, p.z, 11, (k, px, pz, d) => {
          const a = smoothstep(road.halfWidth + 1.6, road.halfWidth - 0.6, d);
          if (a > asphalt[k]) {
            asphalt[k] = a;
            dirt[k] = road.dirt ? 1 : 0;
          }
          verge[k] = Math.max(verge[k], smoothstep(road.halfWidth + 5, road.halfWidth + 0.5, d));
        });
      }
    }
    return { asphalt, verge, dirt };
  }

  texture(data, type, format, mipmaps) {
    const t = new THREE.DataTexture(data, GRID, GRID, format, type);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = mipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
    t.generateMipmaps = mipmaps;
    t.anisotropy = 2;
    t.needsUpdate = true;
    return t;
  }

  grassAt(x, z) {
    return this.trait(x, z, 1);
  }

  wetAt(x, z) {
    return this.trait(x, z, 0);
  }

  trait(x, z, channel) {
    const i = clamp(Math.round((x + HALF_WORLD) / CELL), 0, GRID - 1);
    const j = clamp(Math.round((z + HALF_WORLD) / CELL), 0, GRID - 1);
    return this.traits[(j * GRID + i) * 4 + channel] / 255;
  }
}

/** Shader helper: world position to a texel centre in any of the ground textures. */
export const GROUND_UV = `vec2 groundUv(vec2 p) { return (p + ${HALF_WORLD.toFixed(1)}) / ${CELL.toFixed(1)} / ${GRID.toFixed(1)} + ${(0.5 / GRID).toFixed(8)}; }`;
