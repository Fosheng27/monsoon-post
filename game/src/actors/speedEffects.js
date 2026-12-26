// What speed looks like: streaks of air past the lens, twin flames at the exhaust and a glowing trail on the road.
import * as THREE from '../../vendor/three.module.min.js';
import { clamp, ease } from '../core/mathTools.js';
import { worldUniforms } from '../core/materials.js';

const STREAKS = 70;
const TRAIL = 26;

function streaks() {
  const [position, info] = [[], []];
  for (let i = 0; i < STREAKS; i++) {
    const a = i * 2.39996;
    const r = 1.5 + ((i * 0.618) % 1) * 2.4;
    for (const end of [0, 1]) {
      position.push(Math.cos(a) * r * 1.5, Math.sin(a) * r, 0);
      info.push(end, (i * 0.7548) % 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('info', new THREE.Float32BufferAttribute(info, 2));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, uniforms: { uTime: worldUniforms.uTime, uPower: { value: 0 } },
    vertexShader: `attribute vec2 info; uniform float uTime; uniform float uPower; varying float vFade;
      void main() {
        float run = fract(info.y + uTime * (1.5 + info.y));
        vec3 p = position; p.z = -13.0 + run * 12.0 - info.x * (0.8 + uPower * 2.6);
        vFade = smoothstep(0.0, 0.35, run) * smoothstep(1.0, 0.8, run) * (1.0 - info.x);
        gl_Position = projectionMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: 'uniform float uPower; varying float vFade; void main() { gl_FragColor = vec4(vec3(0.85, 0.95, 1.0) * vFade * uPower * 0.62, 1.0); }',
  });
  const lines = new THREE.LineSegments(g, material);
  lines.frustumCulled = false;
  lines.renderOrder = 9;
  return lines;
}

function flames() {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: worldUniforms.uTime, uHot: { value: new THREE.Color('#ff8a2e') } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; uniform vec3 uHot; varying vec2 vAt;
      void main() { float lick = 0.75 + 0.25 * sin(uTime * 70.0 + vAt.x * 19.0 + vAt.y * 9.0); gl_FragColor = vec4(mix(vec3(0.55, 0.8, 1.0), uHot, smoothstep(0.0, 0.45, vAt.y)) * (1.0 - vAt.y) * lick * 1.5, 1.0); }`,
  });
  const group = new THREE.Group();
  // Open cones lying backwards from the bumper; uv.y runs from nozzle to tip.
  const cone = new THREE.CylinderGeometry(0.02, 0.17, 1, 10, 1, true).translate(0, 0.5, 0).rotateX(-Math.PI / 2);
  for (const x of [-0.45, 0.45]) {
    const m = new THREE.Mesh(cone, material);
    m.position.set(x, 0.36, -2.1);
    group.add(m);
  }
  group.renderOrder = 4;
  group.visible = false;
  return { group, material };
}

function trail() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(TRAIL * 4 * 3), 3));
  g.setAttribute('fade', new THREE.BufferAttribute(new Float32Array(TRAIL * 4), 1));
  const index = [];
  for (let k = 0; k < 2; k++) for (let i = 0; i < TRAIL - 1; i++) {
    const a = k * TRAIL * 2 + i * 2;
    index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3);
  }
  g.setIndex(index);
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uHot: { value: new THREE.Color('#ff8a2e') } },
    vertexShader: 'attribute float fade; varying float vFade; void main() { vFade = fade; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uHot; varying float vFade; void main() { gl_FragColor = vec4(uHot * vFade * 0.8, 1.0); }',
  }));
  mesh.frustumCulled = false;
  mesh.renderOrder = 4;
  mesh.visible = false;
  return mesh;
}

export class SpeedEffects {
  constructor(scene, van) {
    this.van = van;
    this.power = 0;
    this.streaks = streaks();
    this.flames = flames();
    this.trail = trail();
    this.marks = [];
    van.model.add(this.flames.group);
    scene.add(this.streaks, this.trail);
  }

  /** flame, confetti, rainbow, letters or bubbles: what the van leaves behind while it burns. */
  setTrail(kind) {
    this.kind = kind;
    this.setFire({ confetti: '#ff6fae', letters: '#fff0c8', bubbles: '#5fe6ff' }[kind] ?? '#ff8a2e');
  }

  setFire(color) {
    this.flames.material.uniforms.uHot.value.set(color);
    this.trail.material.uniforms.uHot.value.set(color);
  }

  update(dt, driving) {
    const { van } = this;
    this.showOff = Math.max(0, (this.showOff ?? 0) - dt);
    const lit = (driving && van.boosting) || this.showOff > 0;
    const want = !driving || this.showOff > 0 ? 0 : lit ? 1 : clamp((van.speed - 15) / 12) * 0.42;
    this.power += (want - this.power) * ease(lit ? 9 : 4, dt);
    this.streaks.visible = this.power > 0.03;
    this.streaks.material.uniforms.uPower.value = this.power;
    this.flames.group.visible = lit;
    for (const m of this.flames.group.children) m.scale.set(1, 1, 1.1 + Math.random() * 0.9);
    this.layTrail(dt, lit);
    if (!lit) return;
    if (this.kind === 'rainbow') {
      for (const m of [this.flames.material, this.trail.material]) m.uniforms.uHot.value.setHSL((worldUniforms.uTime.value * 0.9) % 1, 1, 0.6);
    } else if (this.kind !== 'flame') {
      this.paperWait = (this.paperWait ?? 0) - dt;
      if (this.paperWait > 0) return;
      this.paperWait = 0.07;
      const { position: p, yaw, velocity } = van;
      this.onPaper?.(p.x - Math.sin(yaw) * 2.6, p.y + 0.5, p.z - Math.cos(yaw) * 2.6, velocity, this.kind);
    }
  }

  layTrail(dt, lit) {
    const { van, marks } = this;
    const p = van.position;
    for (const m of marks) m.age += dt;
    const [sin, cos] = [Math.sin(van.yaw), Math.cos(van.yaw)];
    const here = { x: p.x - sin * 1.7, y: p.y + 0.14, z: p.z - cos * 1.7, sin, cos, age: 0, lit };
    if (!marks.length || Math.hypot(marks[0].x - here.x, marks[0].z - here.z) > 1.3) marks.unshift(here);
    if (marks.length > TRAIL) marks.pop();
    this.trail.visible = marks.some((m) => m.lit && m.age < 0.9);
    if (!this.trail.visible) return;
    const { position, fade } = this.trail.geometry.attributes;
    [-0.76, 0.76].forEach((side, k) => {
      for (let i = 0; i < TRAIL; i++) {
        const m = marks[Math.min(i, marks.length - 1)];
        for (const [e, w] of [[0, -0.13], [1, 0.13]]) {
          const j = k * TRAIL * 2 + i * 2 + e;
          position.setXYZ(j, m.x + m.cos * (side + w), m.y, m.z - m.sin * (side + w));
          fade.setX(j, m.lit && i < marks.length ? clamp(1 - m.age / 0.9) : 0);
        }
      }
    });
    position.needsUpdate = fade.needsUpdate = true;
  }
}
