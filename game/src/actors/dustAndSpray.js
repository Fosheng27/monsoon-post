// Puffs kicked up by tyres, boots and the bow of the boat: small signs of weight.
import * as THREE from '../../vendor/three.module.min.js';
import { clamp } from '../core/mathTools.js';
import { worldUniforms } from '../core/materials.js';

const COUNT = 180;
const DUST = [0.80, 0.66, 0.46];
const SPRAY = [0.93, 0.98, 0.97];
const GOLD = [1, 0.82, 0.3];

export class DustAndSpray {
  constructor(scene) {
    this.puffs = Array.from({ length: COUNT }, () => ({ x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, age: 9, life: 1, size: 1 }));
    this.next = 0;
    this.owed = 0;
    const g = new THREE.BufferGeometry();
    for (const [name, size] of [['position', 3], ['tone', 3], ['look', 2]]) g.setAttribute(name, new THREE.BufferAttribute(new Float32Array(COUNT * size), size));
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uNight: worldUniforms.uNight },
      vertexShader: `attribute vec3 tone; attribute vec2 look; varying vec4 vTone;
        void main() { vec4 p = viewMatrix * vec4(position, 1.0); vTone = vec4(tone, look.x); gl_Position = projectionMatrix * p; gl_PointSize = clamp(look.y * 620.0 / -p.z, 0.0, 220.0); }`,
      fragmentShader: `uniform float uNight; varying vec4 vTone;
        void main() { float d = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vTone.rgb * (1.0 - uNight * 0.72), vTone.a * smoothstep(1.0, 0.15, d)); }`,
    });
    this.points = new THREE.Points(g, material);
    this.points.frustumCulled = false;
    this.points.renderOrder = 4;
    scene.add(this.points);
  }

  puff(x, y, z, tone, { up = 0.8, spread = 0.8, size = 0.5, life = 0.9, vx = 0, vz = 0 } = {}) {
    const p = this.puffs[this.next];
    this.next = (this.next + 1) % COUNT;
    const jitter = () => (Math.random() - 0.5) * 2 * spread;
    Object.assign(p, { x, y, z, vx: vx + jitter(), vy: up * (0.6 + Math.random() * 0.8), vz: vz + jitter(), age: 0, life: life * (0.7 + Math.random() * 0.6), size, tone });
  }

  burst(at, count, tone, options) {
    for (let i = 0; i < count; i++) this.puff(at.x, at.y + 0.15, at.z, tone, options);
  }

  land(at) {
    this.burst(at, 9, DUST, { spread: 2, up: 0.7, size: 0.4 });
  }

  splash(at) {
    this.burst(at, 7, SPRAY, { spread: 1.3, up: 2.6, size: 0.3, life: 0.7 });
  }

  /** Gold glints over something worth picking up. */
  sparkle(at) {
    this.puff(at.x + Math.random() - 0.5, at.y + 0.2, at.z + Math.random() - 0.5, GOLD, { spread: 0.15, up: 1.1, size: 0.12, life: 1.2 });
  }

  /** A small kick of dust or a splash behind a running boot. */
  step(at, surface) {
    const tone = surface === 'water' ? SPRAY : DUST;
    for (let i = 0; i < (surface === 'water' ? 4 : surface === 'sand' ? 2 : 1); i++) this.puff(at.x, at.y + 0.08, at.z, tone, { spread: 0.5, up: surface === 'water' ? 1.6 : 0.4, size: surface === 'road' ? 0.13 : 0.22, life: 0.5 });
  }

  update(dt, game) {
    const { van, boat, mode } = game;
    if (mode === 'van' && van.grounded) {
      const spin = van.throttle > 0.6 && van.speed > 0.5 && van.speed < 6 ? 0.35 : 0;
      const loose = van.onRoad ? Math.max(clamp((van.slip - 2.2) / 4), spin, van.braking && van.speed > 9 ? 0.4 : 0, van.onDirt ? clamp(van.speed / 14) * 0.6 : 0) : clamp(Math.abs(van.speed) / 12) * (1 - game.weather.wet * 0.7);
      this.owed += loose * 46 * dt;
      while (this.owed > 1) {
        this.owed--;
        const side = Math.random() < 0.5 ? -0.75 : 0.75;
        const [sin, cos] = [Math.sin(van.yaw), Math.cos(van.yaw)];
        const wet = van.position.y < 0.3;
        this.puff(van.position.x - sin * 1.3 + cos * side, van.position.y + 0.2, van.position.z - cos * 1.3 - sin * side, wet ? SPRAY : DUST, { vx: van.velocity.x * 0.25, vz: van.velocity.z * 0.25, size: 0.75, life: 1.1 });
      }
    } else if (mode === 'boat' && Math.abs(boat.speed) > 5) {
      this.owed += clamp(boat.speed / 18) * 60 * dt;
      while (this.owed > 1) {
        this.owed--;
        const side = Math.random() < 0.5 ? -1 : 1;
        const [sin, cos] = [Math.sin(boat.yaw), Math.cos(boat.yaw)];
        this.puff(boat.position.x + sin * 1.7 + cos * side * 0.7, boat.position.y + 0.15, boat.position.z + cos * 1.7 - sin * side * 0.7, SPRAY, { vx: cos * side * 2.6 + boat.velocity.x * 0.45, vz: -sin * side * 2.6 + boat.velocity.z * 0.45, up: 2.1, size: 0.34, life: 0.7 });
      }
    }
    const { position, tone, look } = this.points.geometry.attributes;
    this.puffs.forEach((p, i) => {
      p.age += dt;
      const t = p.age / p.life;
      if (t < 1) {
        p.vy -= (p.tone === SPRAY ? 6 : 0.5) * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.z += p.vz * dt;
        tone.setXYZ(i, ...p.tone);
      }
      position.setXYZ(i, p.x, p.y, p.z);
      look.setXY(i, t < 1 ? (1 - t) * 0.5 : 0, p.size * (1 + t * 2));
    });
    position.needsUpdate = tone.needsUpdate = look.needsUpdate = true;
  }
}
