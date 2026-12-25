// The mail boat: a painted outrigger that planes at speed, rolls into turns and rides the swell.
import * as THREE from '../../vendor/three.module.min.js';
import { clamp, ease, lerp } from '../core/mathTools.js';
import { materials, worldUniforms } from '../core/materials.js';
import { MeshBuilder } from '../core/meshBuilder.js';

function hullGeometry(length, width, depth) {
  const rings = 11;
  const profile = [[-1, 1], [-0.86, 0.35], [-0.4, 0], [0.4, 0], [0.86, 0.35], [1, 1]];
  const position = [];
  const index = [];
  for (let i = 0; i <= rings; i++) {
    const t = i / rings;
    const u = t * 2 - 1;
    const beam = Math.max(0.05, (1 - Math.pow(Math.abs(u), 2.6)) * (u > 0 ? 1 : 0.9 + 0.1 * (1 + u)) + (u < 0 ? 0.25 * -u : 0));
    const rise = Math.pow(Math.abs(u), 3) * (u > 0 ? 0.95 : 0.45) * depth;
    for (const [px, py] of profile) position.push(px * width * 0.5 * Math.min(1, beam), py * depth + rise, u * length * 0.5);
    if (i > 0) {
      const n = profile.length;
      const a = (i - 1) * n;
      for (let k = 0; k < n - 1; k++) index.push(a + k, a + k + 1, a + n + k, a + n + k, a + k + 1, a + n + k + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  const flat = g.toNonIndexed();
  flat.computeVertexNormals();
  return flat;
}

/** Any island boat: the courier's own, and the ones moored around town. */
export function drawBoat(b, { hull, trim, canopy, motor = true }) {
  b.add(hullGeometry(6.6, 1.55, 0.72), hull, { y: -0.25, dark: 0.35 });
  b.add(hullGeometry(6.2, 1.36, 0.5), '#b98a58', { y: 0.02, dark: 0.1 });
  b.beam([0, 1.08, 3.2], [0, 1.75, 3.75], 0.09, trim, { flat: 0.05 });
  b.beam([0, 0.75, -3.15], [0, 1.15, -3.5], 0.08, trim, { flat: 0.05 });
  for (const z of [1.5, 0.2, -1.3]) b.box(1.3, 0.07, 0.42, '#d9b07a', { y: 0.38, z });
  for (const s of [-1, 1]) {
    b.beam([s * 2, 0.02, 2.4], [s * 2, 0.02, -2.4], 0.11, trim);
    b.beam([s * 2, 0.02, 2.4], [s * 2, 0.22, 2.95], 0.09, trim);
    for (const z of [1.3, -1.2]) {
      b.beam([0, 0.62, z], [s * 1.5, 0.66, z], 0.05, '#e9d6a8');
      b.beam([s * 1.5, 0.66, z], [s * 2, 0.06, z], 0.05, '#e9d6a8');
    }
  }
  if (canopy) {
    for (const x of [-0.6, 0.6]) for (const z of [0.55, -1.1]) b.beam([x, 0.4, z], [x, 1.95, z], 0.035, '#e9d6a8');
    b.roof(1.6, 0.32, 2.1, canopy, { y: 1.93, z: -0.28 });
  }
  if (motor) {
    b.box(0.3, 0.42, 0.34, '#39424c', { y: 0.72, z: -2.9 });
    b.beam([0, 0.8, -3], [0, -0.5, -3.35], 0.06, '#39424c');
  }
  b.ball(0.13, '#ffd98a', { y: 1.95, z: 3.72, glow: 2 });
}

export class Boat {
  constructor(scene, collision, water) {
    this.collision = collision;
    this.water = water;
    this.model = new THREE.Group();
    const b = new MeshBuilder();
    drawBoat(b, { hull: '#1f8f8a', trim: '#ffd45e', canopy: '#ee5a36' });
    this.model.add(b.mesh(materials.glossy));
    scene.add(this.model);
    this.wake = this.createWake();
    scene.add(this.wake);
    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.seat = new THREE.Vector3(0, -0.22, -1.25);
    this.yaw = 0;
    this.roll = 0;
    this.pitch = 0;
    this.turning = 0;
    this.throttle = 0;
    this.power = 1;
    this.trail = [];
    this.up = new THREE.Vector3(0, 1, 0);
  }

  createWake() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(60 * 6), 3));
    g.setAttribute('fade', new THREE.BufferAttribute(new Float32Array(120), 1));
    const index = [];
    for (let i = 0; i < 59; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
    g.setIndex(index);
    const material = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      uniforms: { uNight: worldUniforms.uNight, uNoise: worldUniforms.uNoise, uTime: worldUniforms.uTime },
      vertexShader: `attribute float fade; varying float vFade; varying float vSide; varying vec2 vAt;
        void main() { vFade = fade; vSide = mod(float(gl_VertexID), 2.0) * 2.0 - 1.0; vAt = position.xz; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
      // Two bright arms of foam with broken lace between them, never a solid sheet.
      fragmentShader: `uniform float uNight; uniform sampler2D uNoise; uniform float uTime; varying float vFade; varying float vSide; varying vec2 vAt;
        void main() {
          float edge = abs(vSide);
          float lace = smoothstep(0.46, 0.66, texture2D(uNoise, vAt * 0.16 + uTime * 0.01).g);
          float arms = smoothstep(0.55, 0.85, edge) * smoothstep(1.0, 0.9, edge);
          float foam = arms * (0.45 + 0.55 * lace) + (1.0 - edge) * lace * 0.5 + smoothstep(0.75, 1.0, vFade) * smoothstep(1.0, 0.4, edge) * 0.5;
          gl_FragColor = vec4(vec3(0.92, 0.97, 0.96) * (1.0 - uNight * 0.6), clamp(foam, 0.0, 1.0) * vFade * 0.8);
        }`,
    });
    const mesh = new THREE.Mesh(g, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    return mesh;
  }

  place(x, z, yaw) {
    this.position.set(x, 0, z);
    this.velocity.set(0, 0, 0);
    this.yaw = yaw;
    this.trail.length = 0;
  }

  get speed() {
    return this.velocity.x * Math.sin(this.yaw) + this.velocity.z * Math.cos(this.yaw);
  }

  update(dt, input) {
    const p = this.position;
    const v = this.velocity;
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const gas = input ? input.drive : 0;
    this.throttle = lerp(this.throttle, gas, ease(2.2, dt));
    let along = v.x * sin + v.z * cos;
    let across = v.x * cos - v.z * sin;
    const top = 19 * this.power;
    along += this.throttle * (this.throttle > 0 ? 7.4 * this.power : 4) * dt;
    along -= along * Math.abs(along) * (7.4 / (top * top)) * this.power * dt + along * 0.1 * dt;
    across -= across * ease(1.7, dt);
    this.turning = lerp(this.turning, input ? -input.turn : 0, ease(3, dt));
    this.yaw += this.turning * clamp(Math.abs(along) / 7, 0.12, 1) * 0.95 * Math.sign(along + 0.01) * dt;
    v.x = sin * along + cos * across;
    v.z = cos * along - sin * across;
    this.moveOverWater(dt, sin, cos);

    const wave = (f, r) => this.water.heightAt(p.x + sin * f + cos * r, p.z + cos * f - sin * r);
    const plane = clamp(along / top) ** 2;
    const level = (wave(2.2, 0) + wave(-2.2, 0) + wave(0, 1.6) + wave(0, -1.6)) / 4;
    p.y = lerp(p.y, level + plane * 0.16, ease(6, dt));
    this.pitch = lerp(this.pitch, (wave(-2.2, 0) - wave(2.2, 0)) / 4.4 - plane * 0.1 - this.throttle * 0.03, ease(5, dt));
    this.roll = lerp(this.roll, (wave(0, 1.6) - wave(0, -1.6)) / 3.2 + this.turning * clamp(along / 14, -0.3, 1) * -0.24, ease(5, dt));
    this.model.position.copy(p);
    this.model.rotation.set(this.pitch, this.yaw, this.roll, 'YXZ');
    this.drawWake(dt, along);
  }

  /** Beaches gently: shallow sand stops the boat instead of letting it drive ashore. */
  moveOverWater(dt, sin, cos) {
    const p = this.position;
    const v = this.velocity;
    const depth = (x, z) => -this.collision.field.sample(x, z);
    for (const axis of ['x', 'z']) {
      const next = { x: p.x, z: p.z };
      next[axis] += v[axis] * dt;
      const ahead = Math.min(depth(next.x + sin * 2.6, next.z + cos * 2.6), depth(next.x - sin * 2.2, next.z - cos * 2.2), depth(next.x, next.z));
      const now = Math.min(depth(p.x + sin * 2.6, p.z + cos * 2.6), depth(p.x - sin * 2.2, p.z - cos * 2.2), depth(p.x, p.z));
      if (ahead > 0.35 || ahead > now) p[axis] = next[axis];
      else v[axis] *= 1 - ease(12, dt);
    }
    p.x = clamp(p.x, -1180, 1180);
    p.z = clamp(p.z, -1180, 1180);
    const hit = this.collision.resolve(p, 1.3, 1);
    if (hit) {
      const into = v.x * hit.nx + v.z * hit.nz;
      if (into < 0) {
        v.x -= into * hit.nx * 1.3;
        v.z -= into * hit.nz * 1.3;
      }
    }
  }

  drawWake(dt, along) {
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    const stern = { x: this.position.x - sin * 2.6, z: this.position.z - cos * 2.6 };
    const last = this.trail[0];
    if (!last || Math.hypot(last.x - stern.x, last.z - stern.z) > 1.1) {
      this.trail.unshift({ ...stern, sin, cos, age: 0, strength: clamp(Math.abs(along) / 12) });
      if (this.trail.length > 60) this.trail.pop();
    }
    const { position, fade } = this.wake.geometry.attributes;
    for (let i = 0; i < 60; i++) {
      const t = this.trail[Math.min(i, this.trail.length - 1)];
      if (i < this.trail.length) t.age += dt;
      const width = 0.35 + t.age * 0.75;
      const y = this.water.heightAt(t.x, t.z) + 0.06;
      position.setXYZ(i * 2, t.x - t.cos * width, y, t.z + t.sin * width);
      position.setXYZ(i * 2 + 1, t.x + t.cos * width, y, t.z - t.sin * width);
      const f = i < this.trail.length ? t.strength * clamp(1 - t.age / 4.5) : 0;
      fade.setX(i * 2, f);
      fade.setX(i * 2 + 1, f);
    }
    position.needsUpdate = fade.needsUpdate = true;
  }
}
