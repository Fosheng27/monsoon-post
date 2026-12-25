// A carpet of grass and rice that follows the camera, placed and coloured on the graphics card from the ground paint.
import * as THREE from '../../vendor/three.module.min.js';
import { worldUniforms } from '../core/materials.js';
import { seededRandom } from '../core/random.js';
import { GROUND_UV, PADDY_AT } from './groundPaint.js';

const AREA = 84;

function tuftGeometry(count) {
  const position = [];
  const index = [];
  const bloom = [];
  for (let blade = 0; blade < 4; blade++) {
    const a = blade * 1.75 + 0.3;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const lean = 0.16 + blade * 0.05;
    const h = 0.42 + (blade % 3) * 0.13;
    const at = (side, up, out) => position.push(c * out - s * side, up, s * out + c * side);
    const k = position.length / 3;
    at(-0.06, 0, 0.05);
    at(0.06, 0, 0.05);
    at(0, h, lean + 0.12);
    index.push(k, k + 1, k + 2);
    bloom.push(0, 0, 0);
  }
  // A flower head, folded away on every tuft that does not bloom.
  for (let petal = 0; petal < 2; petal++) {
    const a = petal * 1.57;
    const [c, s] = [Math.cos(a) * 0.055, Math.sin(a) * 0.055];
    const k = position.length / 3;
    position.push(-c, 0.52, -s, c, 0.52, s, 0, 0.62, 0);
    index.push(k, k + 1, k + 2);
    bloom.push(1, 1, 1);
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('bloom', new THREE.Float32BufferAttribute(bloom, 1));
  g.setIndex(index);
  const random = seededRandom(99);
  const seeds = new Float32Array(count * 4);
  for (let i = 0; i < seeds.length; i++) seeds[i] = random();
  g.setAttribute('seed', new THREE.InstancedBufferAttribute(seeds, 4));
  g.instanceCount = count;
  return g;
}

export class Grass {
  constructor(paint, count = 26000) {
    this.focus = { value: new THREE.Vector2() };
    const material = new THREE.MeshLambertMaterial({ side: THREE.DoubleSide });
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, worldUniforms, {
        uHeights: { value: paint.heightTexture }, uPaint: { value: paint.colorTexture }, uTraits: { value: paint.traitTexture }, uSteps: { value: paint.stepTexture }, uFocus: this.focus,
      });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec4 seed; attribute float bloom; uniform sampler2D uNoise; uniform sampler2D uHeights; uniform sampler2D uPaint; uniform sampler2D uTraits; uniform vec2 uFocus;
          uniform float uTime; uniform float uWind; varying vec3 vBlade;
          ${GROUND_UV}
          ${PADDY_AT}`)
        .replace('#include <begin_vertex>', `
          vec2 spot = uFocus + mod(seed.xy * ${AREA.toFixed(1)} - uFocus, ${AREA.toFixed(1)}) - ${(AREA / 2).toFixed(1)};
          vec4 traits = texture2D(uTraits, groundUv(spot));
          // Rice stands in rows; everything else grows where it likes.
          float rice = step(0.5, traits.b);
          vec2 across = vec2(0.62, 0.785);
          float lane = dot(spot, across);
          spot += across * (floor(lane / 1.013 + 0.5) * 1.013 - lane) * rice;
          vec2 uvSpot = groundUv(spot);
          vec3 patches = texture2D(uNoise, spot * 0.011).rgb;
          float edge = smoothstep(${(AREA / 2).toFixed(1)}, ${(AREA / 2 - 16).toFixed(1)}, distance(spot, uFocus));
          float grow = step(seed.z * 0.92 + 0.08, traits.g) * edge;
          vec3 plot = paddyAt(uvSpot);
          if (rice > 0.5) grow *= step(1.3, plot.x) * step(plot.z, 0.70);
          float blooms = step(fract(seed.w * 37.0), smoothstep(0.50, 0.68, patches.r) * 0.55) * (1.0 - rice);
          grow *= mix(1.0, blooms, bloom);
          float turn = seed.w * 6.283;
          mat2 spin = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
          vec3 transformed = position * (0.62 + seed.z * 0.75) * mix(1.0, 1.15, rice) * grow;
          transformed.xz = spin * transformed.xz;
          float tip = position.y;
          transformed.xz += vec2(0.9, 0.5) * tip * uWind * 0.35 * (sin(uTime * 2.1 + spot.x * 0.35 + spot.y * 0.22) + 0.4);
          transformed += vec3(spot.x, texture2D(uHeights, uvSpot).r - 0.03, spot.y);
          vec3 ground = texture2D(uPaint, uvSpot).rgb;
          vec3 blade = mix(ground, vec3(0.42, 0.36, 0.13), fract(seed.w * 53.0) * 0.38) * mix(0.72, 1.22, smoothstep(0.0, 0.5, tip));
          blade = mix(blade, vec3(0.20, 0.38, 0.07) * mix(0.8, 1.35, tip), rice * step(plot.y, 0.46));
          blade = mix(blade, vec3(0.62, 0.44, 0.09) * mix(0.7, 1.25, tip), rice * step(0.8, plot.y));
          float hue = patches.g + seed.x * 0.16;
          vec3 petals = hue < 0.50 ? vec3(0.95, 0.90, 0.78) : hue < 0.60 ? vec3(0.95, 0.62, 0.10) : vec3(0.72, 0.28, 0.52);
          vBlade = mix(blade, petals, bloom);`);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vBlade;')
        .replace('#include <color_fragment>', 'diffuseColor.rgb = vBlade;')
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
    };
    this.mesh = new THREE.Mesh(tuftGeometry(count), material);
    this.mesh.frustumCulled = false;
    this.mesh.receiveShadow = true;
  }

  update(eye) {
    this.focus.value.set(eye.x, eye.z);
  }
}
