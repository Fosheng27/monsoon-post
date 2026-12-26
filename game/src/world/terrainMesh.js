// Draws the height field as tiles with three levels of detail, hiding tiny cracks with skirts.
import * as THREE from '../../vendor/three.module.min.js';
import { worldUniforms } from '../core/materials.js';
import { PADDY_AT } from './groundPaint.js';
import { CELL, GRID } from './heightField.js';
import { HALF_WORLD } from './regions.js';

const TILE = 50;
const DETAIL = [{ step: 1, until: 210 }, { step: 2, until: 520 }, { step: 5, until: Infinity }];
/** The sea is opaque below about four metres, so tiles deeper than this are never seen. */
const DEEP = -7;

function terrainMaterial(paint) {
  const material = new THREE.MeshLambertMaterial({ map: paint.colorTexture });
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, worldUniforms, { uTraits: { value: paint.traitTexture }, uSteps: { value: paint.stepTexture } });
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vGround;\nvarying vec3 vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGround = position;\nvUp = normal;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vGround; varying vec3 vUp;
        uniform sampler2D uNoise; uniform sampler2D uTraits; uniform vec3 uSkyTop; uniform vec3 uHorizon; uniform vec3 uSunColor; uniform vec3 uSunDir;
        uniform float uWet; uniform float uTime;
        ${PADDY_AT}`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        vec3 grain = texture2D(uNoise, vGround.xz * 0.045).rgb;
        vec3 broad = texture2D(uNoise, vGround.xz * 0.006).rgb;
        float near = smoothstep(260.0, 20.0, distance(cameraPosition, vGround));
        vec3 up = normalize(vUp);
        float steep = smoothstep(0.80, 0.66, up.y + (grain.g - 0.5) * 0.22) * smoothstep(1.4, 3.0, vGround.y);
        float strata = texture2D(uNoise, vec2(vGround.y * 0.05 + broad.r * 0.3, (vGround.x + vGround.z) * 0.006)).b;
        vec3 stone = mix(vec3(0.27, 0.235, 0.22), vec3(0.50, 0.45, 0.42), strata);
        vec4 traits = texture2D(uTraits, vMapUv);
        float terraced = smoothstep(0.12, 0.45, traits.b);
        diffuseColor.rgb = mix(diffuseColor.rgb, stone, steep * 0.85 * (1.0 - terraced));
        float flooded = 0.0;
        if (terraced > 0.0) {
          // The Thousand Steps: flooded, green and golden plots in rows, each with an earth bank round it.
          vec3 plot = paddyAt(vMapUv);
          float away = distance(cameraPosition, vGround);
          float blur = 0.22 + away * 0.0022;
          float level = smoothstep(0.88, 0.95, up.y);
          float inside = smoothstep(0.95 - blur, 0.95 + blur, plot.x + (grain.b - 0.5) * 0.5) * step(0.05, plot.z) * step(plot.z, 0.70) * level;
          float isWater = step(plot.y, 0.46);
          float rows = sin(dot(vGround.xz, vec2(0.62, 0.785)) * 6.2) * smoothstep(130.0, 25.0, away);
          vec3 rice = plot.y > 0.8 ? vec3(0.60, 0.42, 0.075) : mix(vec3(0.16, 0.33, 0.05), vec3(0.27, 0.42, 0.07), fract(plot.y * 7.3));
          rice *= 0.92 + rows * 0.24;
          vec3 crop = mix(rice, vec3(0.055, 0.10, 0.085), isWater);
          float face = smoothstep(0.70, 0.73, plot.z) * smoothstep(0.995, 0.975, up.y);
          float cut = face * smoothstep(0.86, 0.80, plot.z + (grain.g - 0.5) * 0.07);
          vec3 bank = mix(mix(vec3(0.40, 0.25, 0.12), vec3(0.24, 0.34, 0.09), smoothstep(0.35, 0.65, grain.r)), vec3(0.17, 0.27, 0.07), max(face, 1.0 - level));
          bank = mix(bank, vec3(0.33, 0.20, 0.10), cut * 0.8);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(bank, crop, inside), terraced);
          flooded = inside * isWater * smoothstep(0.5, 0.9, terraced);
        }
        diffuseColor.rgb *= 1.0 + (grain.r - 0.5) * 0.20 * near + (broad.g - 0.5) * 0.16;
        diffuseColor.rgb *= 1.0 - uWet * 0.28;
        float wetness = max(traits.r, flooded);`)
      .replace('#include <opaque_fragment>', `
        if (wetness > 0.02) {
          vec3 look = normalize(vGround - cameraPosition);
          vec3 stir = texture2D(uNoise, vGround.xz * 0.16 + uTime * 0.012).rgb;
          vec3 ripple = normalize(vec3((stir.g - 0.5) * 0.10, 1.0, (stir.b - 0.5) * 0.10));
          vec3 bounce = reflect(look, ripple);
          // Low rays meet the hillside behind the paddy, not the pale horizon, so the water keeps its depth.
          vec3 hill = mix(uSkyTop, vec3(0.10, 0.16, 0.10), 0.62) * (0.35 + 0.65 * dot(uHorizon, vec3(0.33)));
          vec3 sky = mix(hill, mix(uHorizon, uSkyTop, 0.62), smoothstep(0.06, 0.30, bounce.y + (stir.r - 0.5) * 0.08));
          sky += uSunColor * pow(max(dot(bounce, uSunDir), 0.0), 220.0) * 2.0;
          float shine = 0.18 + 0.62 * pow(1.0 - max(-look.y, 0.0), 3.0);
          outgoingLight = mix(outgoingLight * 0.8, sky, smoothstep(0.3, 0.55, wetness) * shine);
        }
        #include <opaque_fragment>`);
  };
  return material;
}

function tileIndex(step) {
  const n = TILE / step;
  const row = n + 1;
  const index = [];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * row + i;
      index.push(a, a + row, a + 1, a + 1, a + row, a + row + 1);
    }
  }
  const edge = [];
  for (let i = 0; i <= n; i++) edge.push(i);
  for (let j = 1; j <= n; j++) edge.push(j * row + n);
  for (let i = n - 1; i >= 0; i--) edge.push(n * row + i);
  for (let j = n - 1; j >= 0; j--) edge.push(j * row);
  const base = row * row;
  for (let k = 0; k < edge.length - 1; k++) index.push(edge[k], edge[k + 1], base + k, edge[k + 1], base + k + 1, base + k);
  return { index: new THREE.Uint16BufferAttribute(index, 1), edge };
}

export class TerrainMesh {
  constructor(field, paint) {
    this.group = new THREE.Group();
    this.tiles = [];
    const material = terrainMaterial(paint);
    const shared = DETAIL.map((d) => tileIndex(d.step));
    const tilesAcross = (GRID - 1) / TILE;
    for (let tj = 0; tj < tilesAcross; tj++) {
      for (let ti = 0; ti < tilesAcross; ti++) {
        const range = this.heightRange(field, ti, tj);
        if (range.max < DEEP) continue;
        const levels = DETAIL.map((d, level) => {
          const mesh = new THREE.Mesh(this.tileGeometry(field, ti, tj, d.step, shared[level], range), material);
          mesh.receiveShadow = true;
          mesh.castShadow = level === 0 && range.max > 12;
          mesh.visible = false;
          this.group.add(mesh);
          return mesh;
        });
        const x = (ti + 0.5) * TILE * CELL - HALF_WORLD;
        const z = (tj + 0.5) * TILE * CELL - HALF_WORLD;
        this.tiles.push({ x, z, levels, shown: -1 });
      }
    }
  }

  heightRange(field, ti, tj) {
    let min = Infinity;
    let max = -Infinity;
    for (let j = 0; j <= TILE; j++) {
      for (let i = 0; i <= TILE; i++) {
        const h = field.at(ti * TILE + i, tj * TILE + j);
        min = Math.min(min, h);
        max = Math.max(max, h);
      }
    }
    return { min, max };
  }

  tileGeometry(field, ti, tj, step, shared, range) {
    const n = TILE / step;
    const count = (n + 1) * (n + 1) + shared.edge.length;
    const position = new Float32Array(count * 3);
    const normal = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    const v = new THREE.Vector3();
    const put = (k, i, j, drop) => {
      const gi = ti * TILE + i;
      const gj = tj * TILE + j;
      const h = field.at(gi, gj);
      position.set([gi * CELL - HALF_WORLD, h - drop, gj * CELL - HALF_WORLD], k * 3);
      v.set(field.at(gi - 1, gj) - field.at(gi + 1, gj), 2 * CELL, field.at(gi, gj - 1) - field.at(gi, gj + 1)).normalize();
      normal.set([v.x, v.y, v.z], k * 3);
      uv.set([(gi + 0.5) / GRID, (gj + 0.5) / GRID], k * 2);
    };
    let k = 0;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) put(k++, i * step, j * step, 0);
    for (const e of shared.edge) put(k++, (e % (n + 1)) * step, Math.floor(e / (n + 1)) * step, 3 + step);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(position, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(shared.index);
    const size = TILE * CELL;
    const centre = new THREE.Vector3((ti + 0.5) * size - HALF_WORLD, (range.min + range.max) / 2, (tj + 0.5) * size - HALF_WORLD);
    g.boundingSphere = new THREE.Sphere(centre, Math.hypot(size * 0.71, (range.max - range.min) / 2 + 8));
    return g;
  }

  update(eye) {
    for (const tile of this.tiles) {
      const d = Math.hypot(tile.x - eye.x, tile.z - eye.z);
      const level = DETAIL.findIndex((l) => d < l.until);
      if (level === tile.shown) continue;
      if (tile.shown >= 0) tile.levels[tile.shown].visible = false;
      tile.levels[level].visible = true;
      tile.shown = level;
    }
  }
}

