// How the van drives: weight on four springs, grip that lets go, and a hard time off the road.
import * as THREE from '../../vendor/three.module.min.js';
import { clamp, ease, lerp } from '../core/mathTools.js';
import { SpeedEffects } from './speedEffects.js';
import { VanPaint } from './vanPaint.js';
import { createTrophies } from './vanTrophies.js';
import { createVanModel } from './vanModel.js';

const WHEELBASE = 2.26;
const TRACK = 1.52;
const GRAVITY = 20;

export class Van {
  constructor(scene, collision, water) {
    this.collision = collision;
    this.water = water;
    const { root, body, shell, wheels, parcels, wheelRing, brakes } = createVanModel();
    Object.assign(this, { model: root, body, wheels, parcels, wheelRing, brakes });
    this.trophies = createTrophies(body);
    this.paint = new VanPaint([shell, ...wheels.map((w) => w.spin)]);
    this.pose = 'drive';
    scene.add(root);
    this.headlight = new THREE.SpotLight('#ffe9bf', 0, 70, 0.62, 0.55, 1.1);
    this.headlight.position.set(0, 1, 1.9);
    this.headlight.target.position.set(0, -0.6, 14);
    root.add(this.headlight, this.headlight.target);
    this.effects = new SpeedEffects(scene, this);
    this.position = new THREE.Vector3();
    this.velocity = new THREE.Vector3();
    this.up = new THREE.Vector3(0, 1, 0);
    this.seat = new THREE.Vector3(-0.42, 0.06, 0.4);
    this.yaw = 0;
    this.steer = 0;
    this.throttle = 0;
    this.lean = { pitch: 0, roll: 0, pitchV: 0, rollV: 0, y: 0, yV: 0 };
    this.power = 1;
    this.offroadGrip = 0;
    this.onRoad = true;
    this.slip = 0;
    this.grounded = true;
    this.onBump = null;
    this.radius = 0.92;
    /** Seconds spent pushing against something, and which way the nose is being helped round. */
    this.blocked = 0;
    this.onStranded = null;
    /** Burning the boost; how far the nose points away from the way it travels; seconds left on something slippery. */
    this.boosting = false;
    this.slipAngle = 0;
    this.greased = 0;
    this.leapt = false;
    this.onLeap = null;
    /** The umbrella: owned, and open right now. */
    this.canFloat = false;
    this.floating = false;
  }

  place(x, z, yaw) {
    this.position.set(x, this.collision.groundAt(x, z), z);
    this.velocity.set(0, 0, 0);
    this.yaw = yaw;
    this.up.set(0, 1, 0);
    this.update(0.016, null, 0);
  }

  get speed() {
    return this.velocity.x * Math.sin(this.yaw) + this.velocity.z * Math.cos(this.yaw);
  }

  get flooded() {
    return this.water.heightAt(this.position.x, this.position.z) - this.position.y > 0.75;
  }

  update(dt, input, night) {
    const steps = Math.max(1, Math.ceil(dt / 0.012));
    for (let i = 0; i < steps; i++) this.step(dt / steps, input);
    this.headlight.visible = night > 0.25 && !!input;
    this.headlight.intensity = 130 * night;
    this.showModel(dt);
  }

  step(dt, input) {
    const p = this.position;
    const v = this.velocity;
    const gas = input ? input.drive : 0;
    const handbrake = !input || input.held.has('Space');
    this.greased = Math.max(0, this.greased - dt);
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    let along = v.x * sin + v.z * cos;
    let across = v.x * cos - v.z * sin;
    const near = this.collision.roads.nearest(p.x, p.z);
    this.onRoad = !!near && near.distance < near.road.halfWidth + 1.6;
    this.onDirt = this.onRoad && !!near.road.dirt;
    const hold = this.onRoad ? (near.road.dirt ? 0.9 : 1) : 0.5 + this.offroadGrip * 0.32;
    const boosting = this.boosting && !!input;
    const topSpeed = boosting ? lerp(27, 37, hold) : 24.5 * this.power * lerp(0.42, 1, hold);
    // The handbrake at speed with some lock on is a drift: hardly any braking, very little grip.
    const drifting = !!input && handbrake && Math.abs(along) + Math.abs(across) > 8 && (input.turn !== 0 || this.slipAngle > 0.2);

    // pinch: something else has hold of the wheel as well.
    const wantSteer = input ? -input.turn + (this.pinch ?? 0) : 0;
    // Slow means nimble: nearly full lock at walking pace, a gentle hand at speed.
    const lock = lerp(0.78, 0.075, clamp(Math.abs(along) / 27) ** 0.72);
    this.steer += (wantSteer * lock - this.steer) * ease(wantSteer ? lerp(9, 5, clamp(Math.abs(along) / 14)) : 9, dt);

    if (this.grounded) {
      const slopePull = GRAVITY * 0.62 * (this.up.x * sin + this.up.z * cos);
      let push = slopePull;
      if (gas > 0) push += along < -0.5 ? 17 : 8.6 * this.power * hold * clamp(1 - (along / topSpeed) ** 2, -0.55, 1) + Math.max(0, -slopePull) * 0.55;
      if (boosting) push += 15 * clamp(1.15 - along / topSpeed);
      else if (gas < 0) push -= along > 0.5 ? 17 * lerp(0.6, 1, hold) : 6 * clamp(1 + along / 7);
      // Left alone, it stays where it was left.
      if (gas === 0 && Math.abs(along) < 1.2) push = -along * 6;
      along += push * dt;
      along -= along * (0.12 + (1 - hold) * 0.24) * dt;
      if (gas === 0) along -= Math.sign(along) * Math.min(Math.abs(along), 1.6 * dt);
      if (handbrake) along -= Math.sign(along) * Math.min(Math.abs(along), (!input ? 14 : drifting ? 0.3 : 9) * dt);
      const grip = (this.greased > 0 ? 0.7 : handbrake && input ? 1.7 : 6.4) * lerp(0.42, 1, hold) * (1 - Math.min(0.46, (this.weatherSlick ?? 0) * 0.3));
      const kept = across * across;
      across -= across * ease(grip, dt);
      // Tyres that bite turn the slide back into speed, so a tidy drift costs almost nothing.
      if (along > 4) along = Math.sqrt(along * along + (kept - across * across) * (drifting ? 1.05 : 0.6));
      const angle = Math.atan2(across, Math.max(Math.abs(along), 0.1));
      this.slipAngle = Math.abs(angle);
      const turnRate = (along * Math.tan(this.steer)) / WHEELBASE;
      // The slide settles at a showy angle instead of ending in a spin.
      const hang = drifting && turnRate * angle < 0 ? clamp(1.25 - this.slipAngle / 0.85) : 1;
      this.yaw += turnRate * dt * (drifting ? 1.45 * hang : handbrake && input ? 1.35 : 1);
      if (this.greased > 0) this.yaw += Math.sin(this.greased * 9) * 2.6 * dt;
      this.slip = Math.abs(across);
    } else this.yaw += this.steer * 1.6 * dt;
    const s2 = Math.sin(this.yaw);
    const c2 = Math.cos(this.yaw);
    // Keep the old sideways momentum while the nose turns: that is what makes it drift.
    const vx = sin * along + cos * across;
    const vz = cos * along - sin * across;
    v.x = vx;
    v.z = vz;
    const newAlong = v.x * s2 + v.z * c2;
    this.throttle = lerp(this.throttle, gas, ease(6, dt));
    this.braking = !!input && ((gas !== 0 && gas * along < -0.6) || (input.held.has('Space') && Math.abs(along) > 0.5));
    const [fromX, fromZ] = [p.x, p.z];
    p.x += v.x * dt;
    p.z += v.z * dt;
    this.leap(fromX, fromZ);
    this.hopping = Math.max(0, (this.hopping ?? 0) - dt);
    this.collide(s2, c2);
    this.helpFree(dt, input, s2, c2);
    this.floating = this.canFloat && !this.grounded && !!input?.held.has('Space') && v.y < 2;
    this.standOnWheels(dt, s2, c2);
    this.rockBody(dt, (newAlong - (this.lastAlong ?? newAlong)) / dt, this.grounded ? this.steer * newAlong * Math.abs(newAlong) * 0.05 : 0);
    this.lastAlong = newAlong;
    this.wheelTurn = (this.wheelTurn ?? 0) + (newAlong * dt) / 0.37;
  }

  /** Over the crest of a ramp with some speed on: up and away. */
  leap(fromX, fromZ) {
    if (!this.grounded) return;
    const { x, z } = this.position;
    for (const r of this.collision.ramps) {
      if (Math.abs(r.x - x) > 4 || Math.abs(r.z - z) > 4) continue;
      const before = (fromX - r.x) * r.sin + (fromZ - r.z) * r.cos;
      const after = (x - r.x) * r.sin + (z - r.z) * r.cos;
      if (before * after > 0 || before === after || Math.abs((x - r.x) * r.cos - (z - r.z) * r.sin) > r.halfWidth + 0.5) continue;
      const pace = Math.hypot(this.velocity.x, this.velocity.z);
      if (pace < 9) continue;
      this.position.y = r.crest + 0.05;
      this.velocity.y = Math.min(10.5, 1.8 + pace * 0.24);
      this.grounded = false;
      this.leapt = true;
      this.onLeap?.(pace);
    }
  }

  collide(sin, cos) {
    if (this.hopping > 0) return;
    for (const reach of [1.05, -1.05]) {
      const probe = { x: this.position.x + sin * reach, y: this.position.y + 0.3, z: this.position.z + cos * reach };
      const before = { x: probe.x, z: probe.z };
      const hit = this.collision.resolve(probe, this.radius, 1.6);
      if (!hit) continue;
      this.position.x += probe.x - before.x;
      this.position.z += probe.z - before.z;
      const into = this.velocity.x * hit.nx + this.velocity.z * hit.nz;
      if (into < 0) {
        // Lose only the speed that goes into the wall, and let the nose slide along it.
        this.velocity.x -= into * hit.nx * 1.08;
        this.velocity.z -= into * hit.nz * 1.08;
        // A post or a trunk is slipped round, not run into: half of what is lost goes sideways.
        if (hit.slim && into < -4) {
          const way = Math.sign(cos * hit.nx - sin * hit.nz) || 1;
          this.velocity.x += cos * way * -into * 0.55 + sin * -into * 0.35;
          this.velocity.z += -sin * way * -into * 0.55 + cos * -into * 0.35;
        }
        const glance = cos * hit.nx - sin * hit.nz;
        this.yaw += glance * Math.sign(reach) * Math.min(0.06, 0.004 - into * 0.012);
        if (into < -2.5) this.onBump?.(-into);
      }
    }
  }

  /**
   * Nose against a wall with the pedal down: ease back and swing toward the way out, as a driver would.
   * If nothing helps for a few seconds, ask to be put back on the road.
   */
  helpFree(dt, input, sin, cos) {
    const p = this.position;
    const pushing = input && input.drive !== 0 && this.grounded;
    // Rocking to and fro in one spot is being stuck too.
    const anchor = (this.anchor ??= { x: p.x, z: p.z, time: 0 });
    if (Math.hypot(p.x - anchor.x, p.z - anchor.z) > 7) this.anchor = null;
    else if (pushing && Math.abs(this.speed) < 4 && (anchor.time += dt) > 4) {
      this.anchor = null;
      this.onStranded?.();
      return;
    }
    const from = (this.lastFree ??= { x: p.x, z: p.z });
    if (!pushing || Math.hypot(p.x - from.x, p.z - from.z) > 2.2) {
      this.lastFree = { x: p.x, z: p.z };
      this.blocked = 0;
      return;
    }
    this.blocked += dt;
    if (this.blocked < 0.7) return;
    const way = Math.sign(input.drive);
    // A low wall or a hedge is no reason to stop: over it goes.
    const ahead = { x: p.x + sin * 1.6 * way, z: p.z + cos * 1.6 * way };
    // But never off a bridge.
    const landing = this.collision.groundAt(p.x + sin * 5 * way, p.z + cos * 5 * way, p.y + 2);
    if (this.collision.resolve({ ...ahead, y: p.y + 0.3 }, 0.95, 1.6) && !this.collision.resolve({ x: p.x + sin * 3.2 * way, y: p.y + 1.15, z: p.z + cos * 3.2 * way }, 0.95, 1.6) && landing > p.y - 1.6) {
      this.velocity.set(sin * way * 8.5, 7.6, cos * way * 8.5);
      if (this.anchor) this.anchor.time += 1.3;
      this.position.y += 0.1;
      this.hopping = 0.22;
      this.grounded = false;
      this.blocked = 0;
      this.onHop?.();
      return;
    }
    const closed = (turn) => {
      const [s, c] = [Math.sin(this.yaw + turn), Math.cos(this.yaw + turn)];
      const probe = { x: p.x + s * 2.1 * way, y: p.y + 0.3, z: p.z + c * 2.1 * way };
      return this.collision.resolve(probe, 0.95, 1.6)?.depth ?? 0;
    };
    if (this.blocked < 4.5) {
      if (closed(0) > 0.02) {
        this.wayOut ??= input.turn ? -Math.sign(input.turn) * way : closed(0.7) <= closed(-0.7) ? 1 : -1;
        this.yaw += this.wayOut * 1.5 * dt;
        p.x -= sin * way * 1.7 * dt;
        p.z -= cos * way * 1.7 * dt;
      } else this.wayOut = null;
      return;
    }
    this.blocked = 0;
    this.wayOut = null;
    this.onStranded?.();
  }

  standOnWheels(dt, sin, cos) {
    const p = this.position;
    const v = this.velocity;
    const ground = (f, r) => this.collision.groundAt(p.x + sin * f + cos * r, p.z + cos * f - sin * r, p.y + 0.6);
    const fl = ground(WHEELBASE / 2, -TRACK / 2);
    const fr = ground(WHEELBASE / 2, TRACK / 2);
    const bl = ground(-WHEELBASE / 2, -TRACK / 2);
    const br = ground(-WHEELBASE / 2, TRACK / 2);
    const floor = (fl + fr + bl + br) / 4;
    // What is left when a flat body stands on four uneven points: each wheel reaches for its own ground.
    const twist = (fl - fr - bl + br) / 4;
    this.travel = [twist, -twist, -twist, twist];
    const pitch = (bl + br - fl - fr) / 2 / WHEELBASE;
    const roll = (fl + bl - fr - br) / 2 / TRACK;
    v.y -= GRAVITY * (this.leapt && !this.grounded ? 1 - (this.lift ?? 0) : 1) * dt;
    if (this.floating) v.y = Math.max(v.y, lerp(v.y, -2.6, ease(7, dt)));
    p.y += v.y * dt;
    const slopeSpeed = clamp((floor - (this.lastFloor ?? floor)) / dt, -14, 14);
    this.lastFloor = floor;
    if (p.y <= floor + 0.02 || (this.grounded && p.y - floor < 0.12 && v.y > slopeSpeed - 5)) {
      const impact = slopeSpeed - v.y;
      if (!this.grounded || impact > 3) {
        this.lean.yV -= Math.min(impact, 9) * 0.32;
        // Springs are made for landings: a jump shakes a parcel far less than a wall does.
        if (impact > 7.5) this.onBump?.(impact * (this.leapt ? 0.24 : 0.6), true);
      }
      p.y = floor;
      v.y = slopeSpeed;
      this.grounded = true;
      const tilt = new THREE.Vector3(sin * pitch + cos * roll, 1, cos * pitch - sin * roll).normalize();
      this.up.lerp(tilt, ease(16, dt)).normalize();
    } else {
      this.grounded = false;
    }
  }

  /** The body leans, dives and bounces on its springs. */
  rockBody(dt, accel, sideways) {
    const l = this.lean;
    const spring = (value, speed, target, stiffness, damping) => speed + ((target - value) * stiffness - speed * damping) * dt;
    l.pitchV = spring(l.pitch, l.pitchV, clamp(-accel * 0.0078, -0.1, 0.1), 84, 8);
    l.pitch += l.pitchV * dt;
    l.rollV = spring(l.roll, l.rollV, clamp(sideways * 0.036, -0.15, 0.15), 66, 7.4);
    l.roll += l.rollV * dt;
    const rough = !this.onRoad && this.grounded ? Math.sin(this.wheelTurn * 3.1) * Math.min(Math.abs(this.speed), 12) * 0.05 : 0;
    l.yV = spring(l.y, l.yV + rough * dt * 12, 0, 130, 10);
    l.y = clamp(l.y + l.yV * dt, -0.2, 0.2);
  }

  /** Up off the springs, straight from the road. */
  hop() {
    if (!this.grounded) return false;
    this.velocity.y = 8.4;
    this.position.y += 0.15;
    this.grounded = false;
    this.leapt = true;
    return true;
  }

  showModel(dt) {
    this.paint.update(dt);
    this.trophies.umbrella.visible = this.floating;
    const m = this.model;
    m.position.copy(this.position);
    const forward = new THREE.Vector3(Math.sin(this.yaw), 0, Math.cos(this.yaw));
    const right = new THREE.Vector3().crossVectors(this.up, forward).normalize();
    forward.crossVectors(right, this.up);
    m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, this.up, forward));
    this.body.rotation.set(this.lean.pitch, 0, this.lean.roll);
    this.body.position.y = this.lean.y + 0.02;
    this.brakes.visible = this.braking;
    this.wheelRing.rotation.z = lerp(this.wheelRing.rotation.z, this.steer * -3.4, ease(14, dt));
    this.lean01 = clamp(this.steer / 0.5, -1, 1);
    this.wheels.forEach((w, i) => {
      w.steer.position.y = lerp(w.steer.position.y, 0.37 + clamp((this.travel?.[i] ?? 0) - this.lean.y * 0.25, -0.12, 0.12), ease(18, dt));
      if (w.z > 0) w.steer.rotation.y = lerp(w.steer.rotation.y, this.steer * 1.2, ease(20, dt));
      w.spin.rotation.x = this.wheelTurn ?? 0;
    });
  }

  showTrophies(worn) {
    for (const id in worn) this.trophies[id].visible = !!worn[id];
  }

  showParcels(count) {
    this.parcels.forEach((p, i) => (p.visible = i < count));
  }
}
