// Decides what every patch of ground is: its colour, how wet it is and how much grass grows. The maps reuse this paint.
import * as THREE from '../../vendor/three.module.min.js';
import { clamp, lerp, smoothstep } from '../core/mathTools.js';
import { layeredNoise, noise } from '../core/random.js';
import { CELL, GRID } from './heightField.js';
import { PADDY, cropAt, regionMask, stepsAt } from './islandShape.js';
import { HALF_WORLD } from './regions.js';

const rgb = (hex) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)];
const PAINT = Object.fromEntries(Object.entries({
  seabed: '#c9bd8a', deepbed: '#3f7f86', sand: '#efd7a2', wetSand: '#cdb07c', meadow: '#8fc25a', dryMeadow: '#b9c465', clover: '#6fb35c', forest: '#5da354', earth: '#a8a468',
  jungle: '#479654', rock: '#8f8a86', highRock: '#b3a9ab', heath: '#a3ab66', paddy: '#8cc24a', paddyGold: '#d3b94f', paddyWater: '#46685f', bank: '#a07a48', riser: '#83b04e',
  mud: '#7a6a4c', mangroveGrass: '#7ba25e', townEarth: '#d8b98a', dock: '#b9b2a4', road: '#8f8d84', dirtRoad: '#c49a66', verge: '#bdb670',
}).map(([k, v]) => [k, rgb(v)]));

const mixInto = (out, paint, t) => {
  if (t <= 0) return;
  t = t > 1 ? 1 : t;
  for (let i = 0; i < 3; i++) out[i] = lerp(out[i], paint[i], t);
};

/** Fills out[0..2] with colour, then how wet, how grassy, and how terraced. */
function paintPoint(out, x, z, h, slope) {
  const n = layeredNoise(x / 70, z / 70, 3, 101);
  const fine = noise(x / 13, z / 13, 103);
  out[3] = 0;
  out[4] = 0;
  out[5] = 0;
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
  // Smaller patches: clover in the hollows, a little bare earth where it is steep.
  mixInto(out, PAINT.clover, smoothstep(0.05, 0.5, noise(x / 24, z / 24, 111)) * 0.6);
  mixInto(out, PAINT.dryMeadow, smoothstep(14, 46, h) * 0.45);
  mixInto(out, PAINT.earth, Math.max(smoothstep(0.42, 0.75, noise(x / 17, z / 17, 113)) * 0.16, smoothstep(0.36, 0.66, slope) * 0.45));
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
    const kind = cropAt(x, z);
    const flat = smoothstep(0.55, 0.26, slope);
    mixInto(out, kind > 0.8 ? PAINT.paddyGold : PAINT.paddy, terraces * flat * 0.95);
    mixInto(out, PAINT.riser, terraces * (1 - flat) * 0.95);
    const flooded = kind < 0.46 ? flat * smoothstep(0.45, 0.7, terraces) : 0;
    mixInto(out, PAINT.paddyWater, flooded * 0.95);
    out[5] = terraces;
    grass = lerp(grass, kind < 0.46 ? 0.42 : 1, terraces * flat);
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
    const steps = new Uint16Array(GRID * GRID * 2);
    const roadness = this.markRoads(field, roads);
    const out = [0, 0, 0, 0, 0, 0];
    for (let j = 0; j < GRID; j++) {
      for (let i = 0; i < GRID; i++) {
        const k = j * GRID + i;
        const h = field.data[k];
        const slope = Math.hypot(field.at(i + 1, j) - field.at(i - 1, j), field.at(i, j + 1) - field.at(i, j - 1)) / (2 * CELL);
        paintPoint(out, i * CELL - HALF_WORLD, j * CELL - HALF_WORLD, h, slope);
        const [asphalt, verge] = [roadness.asphalt[k], roadness.verge[k]];
        if (verge > 0) mixInto(out, PAINT.verge, verge * 0.5);
        if (asphalt > 0) mixInto(out, roadness.dirt[k] ? PAINT.dirtRoad : PAINT.road, asphalt);
        for (let c = 0; c < 3; c++) this.color[k * 4 + c] = clamp(out[c], 0, 255);
        this.color[k * 4 + 3] = 255;
        this.traits[k * 4] = out[3] * (1 - verge) * 255;
        this.traits[k * 4 + 1] = out[4] * (1 - verge) * 255;
        this.traits[k * 4 + 2] = out[5] * (1 - verge) * 255;
        this.traits[k * 4 + 3] = 255;
        const [climb, side] = out[5] > 0 ? stepsAt(i * CELL - HALF_WORLD, j * CELL - HALF_WORLD) : [0, 0];
        steps[k * 2] = THREE.DataUtils.toHalfFloat(climb - 9);
        steps[k * 2 + 1] = THREE.DataUtils.toHalfFloat(side + 10);
        heights[k] = THREE.DataUtils.toHalfFloat(h);
      }
    }
    this.colorTexture = this.texture(this.color, THREE.UnsignedByteType, THREE.RGBAFormat, true);
    this.colorTexture.colorSpace = THREE.SRGBColorSpace;
    this.traitTexture = this.texture(this.traits, THREE.UnsignedByteType, THREE.RGBAFormat, true);
    this.stepTexture = this.texture(steps, THREE.HalfFloatType, THREE.RGFormat, false);
    this.heightTexture = this.texture(heights, THREE.HalfFloatType, THREE.RedFormat, false);
  }

  markRoads(field, roads) {
    const asphalt = new Float32Array(GRID * GRID);
    const verge = new Float32Array(GRID * GRID);
    const dirt = new Uint8Array(GRID * GRID);
    for (const road of roads.roads) {
      for (const p of road.points) {
        field.forEachNear(p.x, p.z, 11, (k, px, pz, d) => {
          // Under a low deck nothing may grow tall enough to come up between the planks.
          if (p.bridge) {
            if (p.y - field.data[k] < 2.2) verge[k] = Math.max(verge[k], smoothstep(road.halfWidth + 2.5, road.halfWidth + 0.5, d));
            return;
          }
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

/** Shader helper: x metres to the nearest earth bank, y what grows there, z how far up the step (0 to 1). */
export const PADDY_AT = `uniform sampler2D uSteps;
vec3 paddyAt(vec2 uv) {
  vec2 q = texture2D(uSteps, uv).rg + vec2(9.0, -10.0);
  float base = floor(q.x);
  float part = q.x - base;
  float along = q.y + base * 0.37;
  float plot = floor(along + 0.5);
  float across = abs(along - plot);
  across = min(across, 0.5) * ${PADDY.width.toFixed(1)};
  float edge = (0.5 * ${PADDY.width.toFixed(1)}) - across;
  float toBank = min(min(abs(part - 0.05), min(abs(part - 0.43), abs(part - 0.70))) * ${PADDY.run.toFixed(1)}, edge);
  float crop = fract((plot * 7.0 + base * 13.0 + step(0.43, part) * 5.0) * 0.754877);
  return vec3(toBank, crop, part);
}`;
