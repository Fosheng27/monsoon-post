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

/** A point on the top edge of the big hull, stern -1 to bow 1. */
function gunwale(side, u) {
  const beam = Math.max(0.05, (1 - Math.abs(u) ** 2.6) * (u > 0 ? 1 : 0.9 + 0.1 * (1 + u)) + (u < 0 ? 0.25 * -u : 0));
  return [side * 0.775 * Math.min(1, beam), 0.47 + Math.abs(u) ** 3 * (u > 0 ? 0.95 : 0.45) * 0.72, u * 3.3];
}

/** Paint and gear: a watchful eye on the bow, a rubbing strake, rope, crates, fenders and an oar. */
function dressBoat(b, trim, motor) {
  for (const s of [-1, 1]) {
    b.ball(0.15, '#fffaf0', { x: s * 0.44, y: 0.42, z: 2.28, sx: 0.4, sy: 0.8, ry: s * -0.35, detail: 9, dark: 0 });
    b.ball(0.075, '#1d2f45', { x: s * 0.5, y: 0.42, z: 2.3, sx: 0.4, ry: s * -0.35, detail: 7, dark: 0 });
    for (let i = 0; i < 10; i++) b.beam(gunwale(s, i / 5 - 1), gunwale(s, (i + 1) / 5 - 1), 0.045, trim, { sides: 5 });
    for (const z of [0.9, -0.7]) b.ball(0.13, '#e9d6a8', { x: s * 0.9, y: 0.24, z, sy: 1.5, detail: 8 });
  }
  b.torus(0.2, 0.045, '#e9d6a8', { y: 0.5, z: 1.55, rx: Math.PI / 2, segments: 12 });
  b.beam([0.52, 0.52, 1.9], [0.5, 0.55, -1.2], 0.03, '#b98a58', { sides: 5 });
  b.box(0.2, 0.03, 0.5, '#b98a58', { x: 0.52, y: 0.53, z: 2.1 });
  if (!motor) return;
  b.box(0.52, 0.36, 0.42, '#c79257', { x: -0.22, y: 0.44, z: 1.0, ry: 0.1 });
  b.box(0.53, 0.37, 0.06, '#d8432f', { x: -0.22, y: 0.44, z: 1.0, ry: 0.1 });
  // The tiller comes back to the courier's hand; the post flag flies from the stern.
  b.beam([0.05, 0.98, -2.8], [0.42, 1.02, -1.72], 0.03, '#39424c', { sides: 5 });
  b.box(0.34, 0.1, 0.38, '#ee5a36', { y: 1.12, z: -2.9 });
  b.beam([-0.3, 0.6, -2.7], [-0.36, 2.5, -2.8], 0.025, '#e9d6a8', { sides: 5 });
  b.box(0.02, 0.42, 0.72, '#2f6fa3', { x: -0.42, y: 2.02, z: -3.1 });
  b.box(0.026, 0.14, 0.72, '#ffd45e', { x: -0.42, y: 2.16, z: -3.1 });
}

/** Any island boat: the courier's own, and the ones moored around town. */
export function drawBoat(b, { hull, trim, canopy, motor = true }) {
  b.add(hullGeometry(6.6, 1.55, 0.72), hull, { y: -0.25, dark: 0.35 });
  b.add(hullGeometry(6.2, 1.36, 0.5), '#b98a58', { y: 0.02, dark: 0.1 });
  dressBoat(b, trim, motor);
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
    this.pose = 'sail';
    this.lean01 = 0;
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
    const boosting = this.boosting && !!input;
    const top = 23 * this.power + (boosting ? 13 : 0);
    along += this.throttle * (this.throttle > 0 ? 9 * this.power : 5) * dt + (boosting ? 13 * dt : 0);
    along -= along * Math.abs(along) * ((9 * this.power + (boosting ? 13 : 0)) / (top * top)) * dt + along * 0.1 * dt;
    across -= across * ease(1.7, dt);
    this.turning = lerp(this.turning, input ? -input.turn : 0, ease(3, dt));
    this.lean01 = this.turning;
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
      // A flat hull slides over almost anything wet; only real sand stops it, and gently.
      if (ahead > 0.02 || ahead > now) p[axis] = next[axis];
      else v[axis] *= 1 - ease(7, dt);
      if (ahead < 0.3) v[axis] *= 1 - ease(0.35, dt);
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
