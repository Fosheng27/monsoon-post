// The Gull Gang: three thieves in home-made gull hoods on wheezing scooters. Badly dressed, worse behaved, never harmed.
import * as THREE from '../../vendor/three.module.min.js';
import { clamp, ease } from '../core/mathTools.js';
import { materials } from '../core/materials.js';
import { MeshBuilder } from '../core/meshBuilder.js';
import { createPerson } from './personModel.js';
import { posePerson } from './personPose.js';

const LOOKS = [
  { name: 'Beaky', paint: '#7fd6c2', look: { skin: '#c98a5e', coat: '#5b6f8c', trim: '#ffffff', legs: '#34404c', boots: '#26262b', hair: '#33201b', outfit: 'jacket', hat: 'gull', hatColor: '#fdfdf8', scarf: '#ffd45e', size: 1.08 } },
  { name: 'Chips', paint: '#ff8fa0', look: { skin: '#8d5a3a', coat: '#f4b52e', trim: '#ffffff', legs: '#4c4f6b', boots: '#26262b', hair: '#1f1a18', outfit: 'jacket', hat: 'gull', hatColor: '#fdfdf8', scarf: '#e8503a', size: 0.92 } },
  { name: 'Duchess Squawk', paint: '#9a88bd', look: { skin: '#e0ac84', coat: '#7a3f8c', trim: '#ffd45e', legs: '#34304c', boots: '#26262b', hair: '#a8482c', outfit: 'jacket', hat: 'gull', hatColor: '#fdfdf8', scarf: '#7fd6c2', size: 1 } },
];

function drawScooter(b, paint) {
  const [cream, dark, chrome] = ['#fff1d2', '#26262b', '#dfe3e2'];
  b.box(0.42, 0.07, 0.62, paint, { y: 0.27, z: 0.14 });
  b.ball(0.3, paint, { y: 0.5, z: -0.42, sx: 0.85, sz: 1.5, detail: 12 });
  b.box(0.36, 0.1, 0.62, dark, { y: 0.74, z: -0.36 });
  b.box(0.5, 0.62, 0.07, paint, { y: 0.3, z: 0.52, rx: -0.22 });
  b.box(0.26, 0.34, 0.075, cream, { y: 0.46, z: 0.56, rx: -0.22 });
  b.beam([0, 0.3, 0.72], [0, 1.12, 0.42], 0.045, chrome);
  b.beam([-0.36, 1.12, 0.36], [0.36, 1.12, 0.36], 0.032, chrome);
  for (const s of [-1, 1]) {
    b.beam([s * 0.36, 1.12, 0.36], [s * 0.46, 1.1, 0.3], 0.042, dark);
    b.beam([s * 0.24, 1.14, 0.38], [s * 0.34, 1.36, 0.42], 0.012, chrome, { sides: 4 });
    b.ball(0.07, chrome, { x: s * 0.36, y: 1.4, z: 0.42, sz: 0.4, detail: 8 });
  }
  b.ball(0.13, '#fff3b8', { y: 1.02, z: 0.55, sz: 0.7, detail: 10, glow: 1.6 });
  b.ball(0.2, paint, { y: 0.4, z: 0.78, sy: 0.6, sz: 1.2, detail: 10 });
  b.box(0.2, 0.09, 0.05, '#d3222a', { y: 0.55, z: -0.86, glow: 1.2 });
  // The luggage rack, where other people's parcels go.
  b.box(0.5, 0.04, 0.42, chrome, { y: 0.84, z: -0.88 });
  b.beam([0.2, 0.3, -0.5], [0.24, 0.34, -1.02], 0.05, chrome);
  b.beam([-0.2, 0.84, -1.06], [-0.24, 2.3, -1.16], 0.014, chrome, { sides: 4 });
  b.cone(0.13, 0.4, '#ff6b4a', { x: -0.24, y: 2.14, z: -1.34, rx: -Math.PI / 2, sx: 0.4, sides: 3 });
}

function drawWheel(b) {
  b.torus(0.18, 0.08, '#26262b', { ry: Math.PI / 2, segments: 14, sides: 7 });
  b.tube(0.12, 0.12, 0.09, '#dfe3e2', { x: 0.045, rz: Math.PI / 2, sides: 8 });
  b.box(0.1, 0.24, 0.05, '#fff1d2', { y: -0.12 });
}

const mesh = (draw) => {
  const b = new MeshBuilder();
  draw(b);
  return b.mesh(materials.solid);
};

export function createStolenParcel() {
  return mesh((b) => {
    b.box(0.56, 0.44, 0.54, '#ffb84a', { glow: -0.6, dark: 0 });
    b.box(0.57, 0.45, 0.07, '#e2412f', { glow: -0.6, dark: 0 });
    b.box(0.07, 0.452, 0.55, '#e2412f', { glow: -0.6, dark: 0 });
  });
}

/** Slippery, smelly, and gone in a few seconds. */
export function createFishBox() {
  return mesh((b) => {
    b.box(0.9, 0.3, 0.7, '#b98a58', { y: 0 });
    b.box(1.9, 0.02, 1.7, '#bfe3ea', { y: 0.01, dark: 0 });
    for (let i = 0; i < 6; i++) {
      const [x, z, a] = [Math.cos(i * 1.1) * 0.62, Math.sin(i * 1.9) * 0.5, i * 1.3];
      b.ball(0.12, i % 2 ? '#9fb8c8' : '#e2925a', { x, y: i % 3 ? 0.1 : 0.38, z, sx: 0.6, sy: 0.7, sz: 2, ry: a, detail: 7 });
      b.cone(0.1, 0.16, '#7f98a8', { x: x - Math.sin(a) * 0.24, y: i % 3 ? 0.1 : 0.38, z: z - Math.cos(a) * 0.24, rx: Math.PI / 2, ry: a, sides: 3 });
    }
  });
}

/** One rider and scooter. The gang's brain moves x, z, yaw and speed; this keeps it upright, noisy and silly. */
export class GullRider {
  constructor(scene, collision, index) {
    const { name, paint, look } = LOOKS[index];
    Object.assign(this, { name, collision, x: 0, z: 0, yaw: 0, speed: 0, s: 0, lane: 0, wantLane: 0, away: 0, wobble: 0, spin: 0, cheer: 0, hop: 0, hopV: 0, lean: 0 });
    this.root = new THREE.Group();
    this.root.rotation.order = 'YXZ';
    this.root.add(mesh((b) => drawScooter(b, paint)));
    this.wheels = [0.78, -0.62].map((z) => {
      const w = mesh(drawWheel);
      w.position.set(0, 0.24, z);
      this.root.add(w);
      return w;
    });
    this.person = createPerson(look);
    this.person.root.position.set(0, -0.12, -0.34);
    this.root.add(this.person.root);
    this.parcel = createStolenParcel();
    this.parcel.position.set(0, 0.88, -0.88);
    this.parcel.visible = false;
    this.root.add(this.parcel);
    // Winkers, one a side, for swerves.
    this.winkers = [-1, 1].map((side) => {
      const w = mesh((b) => b.ball(0.17, '#ffa01e', { x: side * 0.52, y: 1.12, z: 0.1, detail: 8, glow: -1.6, dark: 0 }));
      w.visible = false;
      this.root.add(w);
      return w;
    });
    this.root.visible = false;
    scene.add(this.root);
  }

  /** Bumped or startled: a leap, a wobble and a loss of dignity. */
  startle(strength) {
    this.wobble = strength;
    this.hopV = 2.2 + strength * 1.6;
  }

  update(dt, time) {
    this.cheer = Math.max(0, this.cheer - dt);
    this.wobble = Math.max(this.stagger > 0 ? 0.6 : 0, this.wobble - dt * 0.9);
    this.hopV -= 17 * dt;
    this.hop = Math.max(0, this.hop + this.hopV * dt);
    if (this.hop === 0) this.hopV = Math.max(this.hopV, 0);
    const [sin, cos] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    const ground = this.collision.groundAt(this.x, this.z, 1e5);
    const front = this.collision.groundAt(this.x + sin * 0.7, this.z + cos * 0.7, 1e5);
    const back = this.collision.groundAt(this.x - sin * 0.7, this.z - cos * 0.7, 1e5);
    // Off the top of a ramp the scooter flies a little too.
    if (this.lastGround !== undefined && this.lastGround - ground > 0.12 && this.speed > 9 && this.hop < 0.1) this.hopV = 3.6;
    this.lastGround = ground;
    this.root.position.set(this.x, ground + this.hop, this.z);
    this.lean += ((this.wantLane - this.lane) * -0.16 - this.lean) * ease(7, dt);
    // On the road the right-hand side is the positive lane.
    this.winkers.forEach((w, i) => (w.visible = !!this.signal && (i ? -1 : 1) === Math.sign(this.signal) && time % 0.24 < 0.15));
    const shake = Math.sin(time * 17) * this.wobble * 0.3;
    this.root.rotation.set(-Math.atan2(front - back, 1.4) * (this.hop > 0.1 ? 0.3 : 1), this.yaw + this.spin + shake * 0.5, this.lean + shake - (this.signal ?? 0) * 0.14);
    // Seen from far off the loot looks bigger than it is, so the thief never melts into the traffic.
    this.parcel.scale.setScalar(1 + clamp((this.away - 12) / 50) * 1.9);
    for (const w of this.wheels) w.rotation.x += (this.speed * dt) / 0.26;
    posePerson(this.person, dt, { state: 'drive', time, steer: Math.sin(time * 1.7) * 0.1 + shake + (this.signal ?? 0) * 0.5, cheer: this.cheer > 0 || this.wobble > 0.75 || this.stagger > 0 ? 1 : 0 });
  }
}
