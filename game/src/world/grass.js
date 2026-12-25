// A carpet of grass and rice that follows the camera, placed and coloured on the graphics card from the ground paint.
import * as THREE from '../../vendor/three.module.min.js';
import { worldUniforms } from '../core/materials.js';
import { seededRandom } from '../core/random.js';
import { GROUND_UV } from './groundPaint.js';

const AREA = 84;

function tuftGeometry(count) {
  const position = [];
  const index = [];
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
  }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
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
        uHeights: { value: paint.heightTexture }, uPaint: { value: paint.colorTexture }, uTraits: { value: paint.traitTexture }, uFocus: this.focus,
      });
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>
          attribute vec4 seed; uniform sampler2D uHeights; uniform sampler2D uPaint; uniform sampler2D uTraits; uniform vec2 uFocus;
          uniform float uTime; uniform float uWind; varying vec3 vBlade;
          ${GROUND_UV}`)
        .replace('#include <begin_vertex>', `
          vec2 spot = uFocus + mod(seed.xy * ${AREA.toFixed(1)} - uFocus, ${AREA.toFixed(1)}) - ${(AREA / 2).toFixed(1)};
          vec2 uvSpot = groundUv(spot);
          float edge = smoothstep(${(AREA / 2).toFixed(1)}, ${(AREA / 2 - 16).toFixed(1)}, distance(spot, uFocus));
          float grow = step(seed.z * 0.92 + 0.08, texture2D(uTraits, uvSpot).g) * edge;
          float turn = seed.w * 6.283;
          mat2 spin = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
          vec3 transformed = position * (0.75 + seed.z * 0.9) * grow;
          transformed.xz = spin * transformed.xz;
          float tip = position.y;
          transformed.xz += vec2(0.9, 0.5) * tip * uWind * 0.35 * (sin(uTime * 2.1 + spot.x * 0.35 + spot.y * 0.22) + 0.4);
          transformed += vec3(spot.x, texture2D(uHeights, uvSpot).r - 0.03, spot.y);
          vBlade = texture2D(uPaint, uvSpot).rgb * mix(0.72, 1.45, smoothstep(0.0, 0.5, tip));`);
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
