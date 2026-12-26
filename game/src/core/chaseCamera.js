// The camera: orbits freely with the mouse, swings back behind you on the move, and never sinks into a hill.
import * as THREE from '../../vendor/three.module.min.js';
import { worldUniforms } from './materials.js';
import { clamp, ease, lerp, turnToward } from './mathTools.js';

const FRAMING = {
  foot: { distance: 5.6, height: 1.75, pitch: 0.17, fov: 58, side: 0.5 },
  glide: { distance: 8.5, height: 1.9, pitch: 0.24, fov: 66, side: 0 },
  van: { distance: 8.6, height: 2.1, pitch: 0.17, fov: 58, side: 0 },
  storm: { distance: 10.6, height: 2.6, pitch: 0.2, fov: 64, side: 0 },
  boat: { distance: 11.5, height: 2.2, pitch: 0.19, fov: 60, side: 0 },
};

export class ChaseCamera {
  constructor(camera, collision, water) {
    this.camera = camera;
    this.collision = collision;
    this.water = water;
    this.yaw = 0;
    this.pitch = 0.18;
    this.zoom = 1;
    this.view = { ...FRAMING.foot };
    this.focus = new THREE.Vector3();
    this.reach = 6;
    this.shake = 0;
    /** How far a landing has pressed the view down; it eases back up. */
    this.dip = 0;
    this.surge = 0;
    /** 0 to 1 while the boost burns: a wider lens and a longer reach. */
    this.boost = 0;
    this.sensitivity = 1;
    this.scene = null;
  }

  snapTo(target, yaw) {
    this.focus.copy(target);
    this.yaw = yaw;
    this.pitch = 0.16;
  }

  /** Hold the camera on a shot of its own: { eye, look } for lighthouse scenes and the title. */
  hold(shot) {
    this.scene = shot;
  }

  /** How far the view can reach before it would sink into the parked van. */
  shortOfVan(van, dx, dz, max) {
    const [x, z] = [this.focus.x - van.x, this.focus.z - van.z];
    if (Math.abs(this.focus.y - van.y) > 4) return max;
    const along = -(x * dx + z * dz);
    const miss = Math.hypot(x + dx * along, z + dz * along);
    const r = 2.5;
    if (along <= 0 || miss > r) return max;
    return Math.min(max, Math.max(1.2, along - Math.sqrt(r * r - miss * miss)));
  }

  update(dt, input, { mode, position, heading, speed, van, room = Infinity }) {
    const cam = this.camera;
    worldUniforms.uSubject.value = this.scene ? 0 : this.reach;
    if (this.scene) {
      const { eye, look, fov = 50 } = this.scene;
      cam.position.lerp(eye, ease(this.scene.rate ?? 2.5, dt));
      cam.fov = lerp(cam.fov, fov, ease(3, dt));
      cam.updateProjectionMatrix();
      cam.lookAt(look);
      return;
    }
    const goal = FRAMING[mode];
    for (const key in goal) this.view[key] = lerp(this.view[key], goal[key], ease(3.5, dt));
    if (input) {
      this.yaw -= input.lookX * 0.0024 * this.sensitivity;
      this.pitch = clamp(this.pitch + input.lookY * 0.0019 * this.sensitivity, -0.35, 1.25);
      this.zoom = clamp(this.zoom * (1 + input.zoom * 0.09), 0.6, 1.9);
      const idle = performance.now() / 1000 - input.lastLook;
      const pace = clamp(Math.abs(speed) / 9);
      const pull = mode === 'foot' ? 0 : clamp((idle - 1.1) * 1.4) * pace * 2.6;
      if (pull > 0) {
        this.yaw = turnToward(this.yaw, heading + (speed < -2 ? Math.PI : 0), ease(pull, dt));
        this.pitch = lerp(this.pitch, goal.pitch, ease(pull * 0.5, dt));
      }
      if (input.hit('KeyC')) {
        this.yaw = heading;
        this.pitch = goal.pitch;
      }
    }
    const rush = clamp(Math.abs(speed) / 27);
    const target = new THREE.Vector3(position.x, position.y + this.view.height, position.z);
    this.focus.x = lerp(this.focus.x, target.x, ease(mode === 'foot' ? 16 : 24, dt));
    this.focus.z = lerp(this.focus.z, target.z, ease(mode === 'foot' ? 16 : 24, dt));
    this.dip = lerp(this.dip, 0, ease(6, dt));
    this.focus.y = lerp(this.focus.y, target.y - this.dip, ease(this.dip > 0.05 ? 22 : 9, dt));

    // Pulling away stretches the gap, braking closes it: the weight of the ride, felt through the camera.
    const pull = clamp((speed - (this.lastSpeed ?? speed)) / Math.max(dt, 0.001) / 9, -1, 1);
    this.lastSpeed = speed;
    this.surge = lerp(this.surge, mode === 'foot' ? 0 : pull, ease(3, dt));
    const want = this.view.distance * this.zoom * (mode === 'foot' ? 1 : 1 + rush * 0.16 + this.surge * 0.1 + this.boost * 0.1);
    const flat = Math.cos(this.pitch);
    const [dx, dz] = [-Math.sin(this.yaw), -Math.cos(this.yaw)];
    // Just out of the van: come round to its far side, so the courier stands in front of it.
    if (van && this.shortOfVan(van, -Math.sin(this.yaw), -Math.cos(this.yaw), 4) < 2.4 && performance.now() / 1000 - (input?.lastLook ?? 0) > 0.6) {
      this.yaw = turnToward(this.yaw, Math.atan2(van.x - this.focus.x, van.z - this.focus.z), ease(4, dt));
    }
    let clear = this.collision.clearDistance(this.focus.x, this.focus.y, this.focus.z, dx, dz, want * flat + 0.6) / flat;
    if (van) clear = Math.min(clear, this.shortOfVan(van, dx, dz, want * flat + 0.6) / flat);
    const reach = Math.min(want, room, Math.max(0.35, clear));
    this.reach = lerp(this.reach, reach, ease(reach < this.reach ? 60 : 3.5, dt));
    const side = this.view.side * clamp((this.reach - 1.5) / 3.5);
    /** Too close to see past the courier: the game hides them until there is room again. */
    this.crowded = this.reach < 1.1;
    cam.position.set(
      this.focus.x + dx * flat * this.reach - Math.cos(this.yaw) * side,
      this.focus.y + Math.sin(this.pitch) * this.reach,
      this.focus.z + dz * flat * this.reach + Math.sin(this.yaw) * side,
    );
    // Hemmed in behind the van: go up and look down, never sit on the roof rack.
    if (mode !== 'foot') cam.position.y += clamp(1.15 - this.reach / want) * 4.2;
    // A bank of earth between the eye and its subject is looked over, not into.
    for (const t of [0.2, 0.35, 0.6, 0.85]) {
      const ground = this.collision.field.sample(lerp(this.focus.x, cam.position.x, t), lerp(this.focus.z, cam.position.z, t)) + 0.35;
      cam.position.y = Math.max(cam.position.y, Math.min(this.focus.y + (ground - this.focus.y) / t, this.focus.y + 7));
    }
    const floor = Math.max(this.collision.field.sample(cam.position.x, cam.position.z), this.water.heightAt(cam.position.x, cam.position.z));
    cam.position.y = Math.max(cam.position.y, floor + 0.55);
    this.shake = Math.max(this.boost * 0.2, this.shake - dt * 2.2);
    if (this.shake > 0) cam.position.y += Math.sin(performance.now() * 0.06) * this.shake * 0.12;
    cam.lookAt(this.focus.x - Math.cos(this.yaw) * side, this.focus.y + 0.15, this.focus.z + Math.sin(this.yaw) * side);
    const fov = this.view.fov + (mode === 'foot' ? 0 : rush * rush * 13 + this.boost * 15);
    if (Math.abs(cam.fov - fov) > 0.05) {
      cam.fov = lerp(cam.fov, fov, ease(5, dt));
      cam.updateProjectionMatrix();
    }
  }
}
