// The courier on foot: running with momentum, jumping, swimming, and gliding under a mail kite.
import * as THREE from '../../vendor/three.module.min.js';
import { clamp, ease, lerp, turnToward } from '../core/mathTools.js';
import { materials } from '../core/materials.js';
import { MeshBuilder } from '../core/meshBuilder.js';
import { COURIER_LOOK, createPerson } from './personModel.js';
import { posePerson } from './personPose.js';

const GRAVITY = 21;

function buildKite() {
  const b = new MeshBuilder();
  const cloth = new THREE.BufferGeometry();
  const tips = [[0, 0.35, 1.1], [-2.3, 0, -0.35], [0, 0.55, -0.15], [2.3, 0, -0.35], [0, 0.1, -1.1]];
  const faces = [[0, 1, 2], [0, 2, 3], [1, 4, 2], [2, 4, 3]];
  cloth.setAttribute('position', new THREE.Float32BufferAttribute(faces.flatMap((f) => f.flatMap((i) => tips[i])), 3));
  cloth.computeVertexNormals();
  b.add(cloth, '#ff6b4a', { dark: 0 });
  b.beam([-2.3, 0, -0.35], [2.3, 0, -0.35], 0.03, '#f7e7bd');
  b.beam([0, 0.35, 1.1], [0, 0.1, -1.1], 0.03, '#f7e7bd');
  // The bar hangs where the hands are.
  b.beam([-0.62, -0.7, 0.6], [0.62, -0.7, 0.6], 0.032, '#7a4526');
  for (const x of [-0.6, 0.6]) {
    b.beam([x, -0.7, 0.6], [x * 2, 0.06, -0.1], 0.016, '#f7e7bd');
    b.beam([x, -0.7, 0.6], [0, 0.35, 1.1], 0.016, '#f7e7bd');
  }
  for (let i = 0; i < 4; i++) b.box(0.2, 0.02, 0.3, i % 2 ? '#ffd45e' : '#fff3d6', { y: 0.05 - i * 0.08, z: -1.35 - i * 0.42 });
  const kite = b.mesh(materials.fronds);
  kite.position.y = 2.35;
  kite.visible = false;
  return kite;
}

export class Courier {
  constructor(scene, collision, water) {
    this.collision = collision;
    this.water = water;
    this.model = createPerson(COURIER_LOOK);
    this.kite = buildKite();
    this.model.root.add(this.kite);
    this.parcel = this.buildParcel();
    this.model.torso.add(this.parcel);
    scene.add(this.model.root);
    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.yaw = 0;
    this.stride = 0;
    this.grounded = true;
    this.airTime = 0;
    this.state = 'ground';
    this.canGlide = false;
    this.speedBoost = 1;
    this.onStep = null;
    this.onLand = null;
    this.waveTime = 0;
    this.cheerTime = 0;
    this.landed = 0;
    /** Where the courier stands while a moment lasts, or null. */
    this.showOff = null;
    /** Set by the game close to a counter: the parcel comes off the back and into the arms. */
    this.inHands = false;
  }

  buildParcel() {
    const b = new MeshBuilder();
    b.box(0.38, 0.32, 0.25, '#c79257');
    b.box(0.385, 0.035, 0.255, '#d9483b', { y: 0.145 });
    b.box(0.035, 0.325, 0.255, '#d9483b');
    b.box(0.1, 0.075, 0.26, '#fff6e4', { x: 0.1, y: 0.2 });
    for (const s of [-1, 1]) b.ball(0.05, '#d9483b', { x: s * 0.045, y: 0.34, sy: 0.6, sz: 0.5, rz: s * 0.5, detail: 7 });
    const mesh = b.mesh(materials.solid);
    mesh.visible = false;
    return mesh;
  }

  place(x, z, yaw = this.yaw, y = null) {
    this.position.set(x, y ?? this.collision.groundAt(x, z), z);
    this.velocity.set(0, 0, 0);
    this.yaw = yaw;
    this.grounded = true;
  }

  get speed() {
    return Math.hypot(this.velocity.x, this.velocity.z);
  }

  update(dt, input, cameraYaw, time) {
    const p = this.position;
    const v = this.velocity;
    const forward = input ? input.drive : 0;
    const side = input ? input.turn : 0;
    const moving = forward !== 0 || side !== 0;
    const running = input?.held.has('ShiftLeft') || input?.held.has('ShiftRight');
    const ground = this.collision.groundAt(p.x, p.z, p.y);
    const surface = this.water.heightAt(p.x, p.z);
    const swimming = surface - ground > 1.15 && p.y < surface - 0.75;
    let top = running ? 8.4 : 4.3;
    top *= this.speedBoost;
    this.swimming = swimming;
    if (swimming) top = running ? 3.6 : 2.6;
    else if (surface - ground > 0.35 && this.grounded) top *= 0.62;

    const gliding = this.state === 'glide';
    if (moving) {
      const heading = cameraYaw + Math.atan2(-side, forward);
      const wishX = Math.sin(heading) * top;
      const wishZ = Math.cos(heading) * top;
      if (gliding) {
        this.yaw = turnToward(this.yaw, heading, ease(1.9, dt));
      } else {
        const grip = this.grounded ? (running ? 7 : 9.5) : swimming ? 3 : 2.2;
        v.x += (wishX - v.x) * ease(grip, dt);
        v.z += (wishZ - v.z) * ease(grip, dt);
        this.yaw = turnToward(this.yaw, heading, ease(this.grounded ? 11 : 4, dt));
      }
    } else if (!gliding) {
      const stop = ease(this.grounded ? 9 : swimming ? 2 : 0.4, dt);
      v.x -= v.x * stop;
      v.z -= v.z * stop;
    }

    if (input?.hit('Space') && (this.grounded || swimming || this.airTime < 0.12)) {
      v.y = swimming ? 5 : 8.2;
      this.grounded = false;
      this.airTime = 0.2;
    }
    const wantsGlide = this.canGlide && !this.grounded && !swimming && input?.held.has('Space') && (gliding || (v.y < 1.5 && p.y - ground > 2.2));
    if (wantsGlide) {
      const pace = 13.5 + (running ? 3.5 : 0);
      v.x += (Math.sin(this.yaw) * pace - v.x) * ease(1.6, dt);
      v.z += (Math.cos(this.yaw) * pace - v.z) * ease(1.6, dt);
      const rise = clamp((this.collision.field.sample(p.x + v.x, p.z + v.z) - ground) * 0.12, 0, 1.6);
      v.y += (-2.3 - (running ? 1.4 : 0) + rise - v.y) * ease(3.2, dt);
    } else if (swimming) {
      v.y += ((surface - 0.95 - p.y) * 5 - v.y) * ease(5, dt);
    } else if (!this.grounded) {
      v.y -= GRAVITY * dt;
    }

    p.addScaledVector(v, dt);
    const bump = this.collision.resolve(p, 0.36);
    if (bump) {
      const into = v.x * bump.nx + v.z * bump.nz;
      if (into < 0) {
        v.x -= into * bump.nx;
        v.z -= into * bump.nz;
      }
    }
    this.settle(dt, swimming, wantsGlide);
    this.animate(dt, swimming, wantsGlide, time);
  }

  settle(dt, swimming, gliding) {
    const p = this.position;
    const v = this.velocity;
    const floor = this.collision.groundAt(p.x, p.z, p.y);
    if (swimming) {
      this.grounded = false;
      this.airTime = 0;
      p.y = Math.max(p.y, floor);
      return;
    }
    if (this.grounded) {
      if (p.y - floor > 0.75) this.grounded = false;
      else {
        p.y += (floor - p.y) * ease(24, dt);
        v.y = 0;
        const steep = this.collision.field.slope(p.x, p.z, 1.2);
        if (steep > 1.05 && floor - this.collision.field.sample(p.x, p.z) < 0.2) this.slide(dt, steep);
        this.airTime = 0;
      }
    } else {
      this.airTime += dt;
      if (p.y <= floor && v.y <= 0) {
        this.onLand?.(-v.y);
        this.landed = clamp((-v.y - 3) / 9, 0, 1);
        if (-v.y > 9) {
          v.x *= 0.45;
          v.z *= 0.45;
        }
        p.y = floor;
        v.y = 0;
        this.grounded = true;
      }
    }
    if (gliding && p.y <= floor) this.grounded = true;
  }

  slide(dt, steep) {
    const f = this.collision.field;
    const { x, z } = this.position;
    const push = (steep - 1.05) * 22 * dt;
    this.velocity.x += (f.sample(x - 1, z) - f.sample(x + 1, z)) * push;
    this.velocity.z += (f.sample(x, z - 1) - f.sample(x, z + 1)) * push;
  }

  animate(dt, swimming, gliding, time) {
    this.state = swimming ? 'swim' : gliding ? 'glide' : this.grounded || this.airTime < 0.1 ? 'ground' : 'air';
    const before = Math.floor(this.stride / Math.PI);
    this.stride += dt * (swimming ? 5 : this.speed * (this.speed > 5 ? 1.45 : 2.05));
    if (this.state === 'ground' && this.speed > 1 && Math.floor(this.stride / Math.PI) !== before) this.onStep?.(this.position, this.speed);
    this.waveTime = Math.max(0, this.waveTime - dt);
    this.cheerTime = Math.max(0, this.cheerTime - dt);
    this.landed = Math.max(0, this.landed - dt * 3.4);
    const carry = this.parcel.visible && this.inHands && this.state === 'ground' && this.speed < 6 && !this.cheerTime;
    this.holdParcel(carry, dt);
    posePerson(this.model, dt, { speed: this.speed, stride: this.stride, state: this.state, time, wave: this.waveTime, cheer: this.cheerTime, carry, landed: this.landed, vy: this.velocity.y });
    this.kite.visible = gliding;
    this.model.root.position.copy(this.position);
    this.model.root.rotation.set(0, this.yaw, 0);
  }

  holdParcel(inArms, dt) {
    const p = this.parcel.position;
    this.parcelSwing = lerp(this.parcelSwing ?? 0, inArms ? 1 : 0, ease(9, dt));
    const t = this.parcelSwing;
    // It swings round the shoulder, not through the courier.
    p.set(Math.sin(t * Math.PI) * 0.42, lerp(0.09, 0.02, t), lerp(-0.31, 0.37, t));
  }

  /** Out of the seat for a moment of glory: standing at a spot, arms up. */
  standAt(spot, facing, dt, time) {
    this.waveTime = Math.max(0, this.waveTime - dt);
    posePerson(this.model, dt, { time, cheer: this.cheerTime, wave: this.waveTime });
    this.kite.visible = false;
    this.model.root.position.set(spot.x, spot.y, spot.z);
    this.model.root.rotation.set(0, facing, 0);
  }

  sitIn(vehicle, seat, dt, time) {
    this.position.copy(vehicle.position);
    this.velocity.set(0, 0, 0);
    this.state = vehicle.pose;
    this.kite.visible = false;
    this.cheerTime = Math.max(0, this.cheerTime - dt);
    posePerson(this.model, dt, { state: vehicle.pose, time, steer: vehicle.lean01 ?? 0, cheer: this.cheerTime });
    this.model.root.position.copy(seat).applyQuaternion(vehicle.model.quaternion).add(vehicle.model.position);
    this.model.root.quaternion.copy(vehicle.model.quaternion);
    this.yaw = vehicle.yaw;
  }
}
