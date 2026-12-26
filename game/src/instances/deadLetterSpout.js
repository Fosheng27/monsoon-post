// The Dead Letter Spout: sail into the waterspout, ride it up on a lent kite catching lost letters, then leap and glide to the ring on the beach.
import * as THREE from '../../vendor/three.module.min.js';
import { SPOUT_HEIGHT, Waterspout, spoutRadius } from '../world/waterspout.js';
import { posePerson } from '../actors/personPose.js';
import { envelope } from '../quests/looseLetters.js';
import { TAU, clamp, ease, turnToward } from '../core/mathTools.js';
import { materials, glowTexture } from '../core/materials.js';
import { MeshBuilder } from '../core/meshBuilder.js';

export const SPOUT = { x: 330, z: 640 };
const RING = { x: 242, z: 398 };
const [BULLSEYE, WIDE_RING] = [6, 15];
const SECONDS = 31;
const TURNS = 3.25;
const [CLIMB_LETTERS, GLIDE_LETTERS] = [32, 8];
const [SIDE, RISE] = [6.5, 4.5];
const CATCH = 3;
/** Letters this near on the way up are drawn to the satchel: near enough is good enough. */
const DRAW = 3.7;
/** Balls of lightning on the way up: how far along, one after another. */
const SPARKS = [0.2, 0.31, 0.42, 0.53, 0.63, 0.73, 0.82, 0.91];
const SPARK_REACH = 2.9;
const DIRECTION = Math.atan2(RING.x - SPOUT.x, RING.z - SPOUT.z);

export class DeadLetterSpout {
  id = 'spout';
  title = 'Dead Letter Spout';
  color = '#ffd27a';
  marks = [20, 34, 44];
  unit = 'letters';
  rule = 'Forty years of lost letters go round in there. A kite lifts you up through them. Steer into the letters and round the lightning, then leap from the top and glide to the ring on the beach: it is worth five letters, and its middle ten.';
  prize = { id: 'letters', text: 'the Paper Trail for your exhaust' };
  detail = 'By boat, off Long Amber';

  constructor(game) {
    this.game = game;
    this.spot = { ...SPOUT };
    this.reach = 46;
    this.byBoat = true;
    this.art = new Waterspout(game.scene, SPOUT);
    this.phase = 'idle';
    this.letters = new THREE.InstancedMesh(envelope(), materials.solid, CLIMB_LETTERS + GLIDE_LETTERS);
    this.letters.frustumCulled = false;
    this.sparks = SPARKS.map(() => this.createSpark());
    this.ring = this.createRing();
    this.pose = new THREE.Object3D();
    this.letters.visible = false;
    game.scene.add(this.letters, this.ring, ...this.sparks);
    this.p = new THREE.Vector3();
  }

  createSpark() {
    const group = new THREE.Group();
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#b9d4ff', blending: THREE.AdditiveBlending, depthWrite: false }));
    glow.scale.setScalar(9);
    const b = new MeshBuilder();
    let from = [0, -9, 0];
    for (let i = 1; i <= 9; i++) {
      const to = [Math.sin(i * 7.3) * 1.3, -9 + i * 2, Math.cos(i * 5.1) * 1.3];
      b.beam(from, to, 0.16, '#fdf6c8', { glow: -2, sides: 4 });
      from = to;
    }
    b.ball(1.1, '#fff9dc', { glow: -2, detail: 10 });
    const bolt = b.mesh(materials.solid, { cast: false, receive: false });
    group.add(glow, bolt);
    group.visible = false;
    group.userData = { bolt };
    return group;
  }

  createRing() {
    const b = new MeshBuilder();
    b.torus(WIDE_RING, 0.45, '#ffc23a', { rx: Math.PI / 2, segments: 48, glow: -1, dark: 0 });
    b.torus(BULLSEYE, 0.4, '#fff6e4', { rx: Math.PI / 2, segments: 36, glow: -1, dark: 0 });
    b.torus(1.2, 0.5, '#e2412f', { rx: Math.PI / 2, segments: 20, glow: -1, dark: 0 });
    const mesh = b.mesh(materials.solid, { cast: false, receive: false });
    mesh.position.set(RING.x, this.game.field.sample(RING.x, RING.z) + 0.5, RING.z);
    mesh.visible = false;
    return mesh;
  }

  // ---- the way up ----

  /** A place in the climb: t from 0 at the foot to 1 at the top, side to the flyer's right and up in metres. */
  path(t, side = 0, up = 0) {
    const a = DIRECTION - Math.PI / 2 - (1 - t) * TAU * TURNS;
    const r = spoutRadius(clamp(t)) + 9.5 + side;
    return new THREE.Vector3(SPOUT.x + Math.sin(a) * r, 5 + t * (SPOUT_HEIGHT - 4) + up, SPOUT.z + Math.cos(a) * r);
  }

  begin() {
    const { game } = this;
    this.phase = 'climb';
    this.time = this.t = 0;
    this.side = this.up = this.vSide = this.vUp = 0;
    this.caught = 0;
    this.stun = 0;
    this.flash = 0;
    // The letters hang in a long weave, so one good line catches them all.
    this.list = Array.from({ length: CLIMB_LETTERS }, (_, i) => {
      const t = 0.06 + (i / CLIMB_LETTERS) * 0.9;
      const row = Math.floor(i / 4);
      const side = Math.sin(row * 2.1 + 0.6) * SIDE * 0.75 + (i % 4) * 0.5;
      const up = Math.cos(row * 1.7) * RISE * 0.7;
      return { at: this.path(t, side, up), taken: false };
    });
    const top = this.path(1);
    for (let i = 0; i < GLIDE_LETTERS; i++) {
      const f = 0.16 + (i / GLIDE_LETTERS) * 0.66;
      const weave = Math.sin(i * 0.9) * 9;
      const [dx, dz] = [RING.x - top.x, RING.z - top.z];
      const run = Math.hypot(dx, dz);
      const y = top.y + (this.ring.position.y - top.y) * f + 5 * Math.sin(f * Math.PI);
      this.list.push({ at: new THREE.Vector3(top.x + dx * f - (dz / run) * weave, y, top.z + dz * f + (dx / run) * weave), taken: false });
    }
    this.charges = SPARKS.map((t, i) => {
      // Always beside a row of letters, never on top of one.
      const row = Math.floor(((t - 0.06) / 0.9) * CLIMB_LETTERS / 4);
      const side = -Math.sign(Math.sin(row * 2.1 + 0.6)) * SIDE * (i % 3 === 2 ? 0.1 : 0.62);
      return { t, side, up: Math.cos(row * 1.7) * RISE * -0.3, done: false };
    });
    this.sparks.forEach((s, i) => {
      s.position.copy(this.path(this.charges[i].t, this.charges[i].side, this.charges[i].up));
      s.visible = true;
    });
    this.letters.visible = this.ring.visible = true;
    game.boat.velocity.set(0, 0, 0);
    game.mode = 'foot';
    game.afterBagChange();
    game.player.velocity.set(0, 0, 0);
    game.audio.burst(500, 1.2, 0.25, 'bandpass');
    game.ui.hud.banner('Up you go!', 'A and D steer, W and S climb and sink.');
  }

  get flying() {
    return this.phase === 'climb' || this.phase === 'glide';
  }

  update(dt) {
    const { game } = this;
    this.art.update(game.time, game.camera.position);
    if (!this.flying) return;
    const { input } = game;
    this.time += dt;
    this.flash = Math.max(0, this.flash - dt);
    this.stun = Math.max(0, this.stun - dt);
    if (this.phase === 'climb') this.climb(dt, input);
    else this.glide(dt, input);
    if (!this.flying) return;
    this.pull = ease(5, dt);
    this.collect();
    this.showLetters();
    // The ring is always kept in view, unless the player is looking round.
    if (this.phase === 'glide' && performance.now() / 1000 - input.lastLook > 1.2) game.chase.yaw = turnToward(game.chase.yaw, this.yaw, ease(3.4, dt));
    game.ui.hud.chip(`${this.caught} letter${this.caught === 1 ? '' : 's'}`, `Gold ${this.marks[2]}, ring +5 or +10`);
  }

  climb(dt, input) {
    const { game } = this;
    this.vSide += (input.turn * 10.5 - this.vSide) * ease(4.6, dt);
    this.vUp += (input.drive * 8 - this.vUp) * ease(4.6, dt);
    this.side = clamp(this.side + this.vSide * dt, -SIDE, SIDE);
    this.up = clamp(this.up + this.vUp * dt, -RISE, RISE);
    this.t += (dt / SECONDS) * (this.stun ? 0.45 : 1);
    this.p.copy(this.path(this.t, this.side, this.up));
    const ahead = this.path(this.t + 0.01, this.side, this.up);
    this.yaw = Math.atan2(ahead.x - this.p.x, ahead.z - this.p.z);
    this.show(dt, this.vSide * 0.05 + (this.stun ? Math.sin(this.time * 30) * 0.3 : 0), -this.vUp * 0.03 - 0.12);
    this.charges.forEach((c, i) => {
      const spark = this.sparks[i];
      spark.userData.bolt.rotation.y = Math.floor(this.time * 14 + i) * 1.3;
      spark.userData.bolt.visible = Math.sin(this.time * 23 + i * 3) > -0.4;
      if (c.done || this.t < c.t) return;
      c.done = true;
      const miss = Math.hypot(c.side - this.side, c.up - this.up);
      if (miss < SPARK_REACH) this.zap();
      else if (miss < SPARK_REACH + 1.8) game.stunts.trick('Dodged lightning', 60, 0);
    });
    const eye = this.path(this.t - 0.036, this.side * 0.7 + 4.5, this.up * 0.7 + 3.4);
    const look = this.path(this.t + 0.03, this.side * 0.8 - 1.5, this.up * 0.8 + 0.8);
    game.chase.hold({ eye, look, fov: 68, rate: 10 });
    if (this.t >= 1) this.leap();
  }

  zap() {
    const { game } = this;
    this.stun = 1.1;
    game.weather.flash = 1;
    game.audio.crack();
    game.chase.shake = 1;
    const lost = Math.min(2, this.caught);
    this.caught -= lost;
    game.ui.hud.toast(lost ? `Zap! ${lost} letter${lost === 1 ? '' : 's'} blown away` : 'Zap! Steer round the bright bolts', 'warn');
  }

  // ---- the way down ----

  leap() {
    const { game } = this;
    this.phase = 'glide';
    this.time = 0;
    this.speed = 17;
    this.fall = -3;
    this.roll = 0;
    this.yaw = Math.atan2(RING.x - this.p.x, RING.z - this.p.z);
    for (const s of this.sparks) s.visible = false;
    game.chase.hold(null);
    game.chase.snapTo(this.p, this.yaw);
    game.chase.pitch = 0.42; // high enough to see the ring over the top of the kite
    game.input.lastLook = -10;
    game.audio.leap();
    game.ui.hud.banner('Leap!', 'Glide to the ring on the beach. W dives, S floats.');
  }

  glide(dt, input) {
    const { game } = this;
    const [pace, sink] = input.drive > 0 ? [24, 10.5] : input.drive < 0 ? [12, 2.4] : [17, 5.6];
    this.speed += (pace - this.speed) * ease(1.8, dt);
    this.fall += (-sink - this.fall) * ease(2.2, dt);
    this.roll += (input.turn * 0.55 - this.roll) * ease(4, dt);
    this.yaw -= this.roll * 1.9 * dt;
    this.p.x += Math.sin(this.yaw) * this.speed * dt;
    this.p.z += Math.cos(this.yaw) * this.speed * dt;
    this.p.y += this.fall * dt;
    this.show(dt, this.roll, clamp(-0.1 - (this.fall + 5) * 0.05, -0.3, 0.45));
    const floor = Math.max(game.collision.groundAt(this.p.x, this.p.z, this.p.y + 1), game.world.water.heightAt(this.p.x, this.p.z) - 0.6);
    if (this.p.y <= floor + 0.1) this.land(floor);
  }

  land(floor) {
    const { game } = this;
    const { player } = game;
    const away = Math.hypot(this.p.x - RING.x, this.p.z - RING.z);
    const bonus = away < BULLSEYE ? 10 : away < WIDE_RING ? 5 : 0;
    const dock = game.world.docks.find((d) => d.name === 'Long Amber jetty');
    const wet = game.world.water.heightAt(this.p.x, this.p.z) > game.field.sample(this.p.x, this.p.z) + 0.6 && floor < 1;
    this.stop();
    // Whoever comes down in the sea is fished out and stood on the jetty, next to the boat.
    if (wet) player.place(dock.standX, dock.standZ, dock.yaw + Math.PI);
    else player.place(this.p.x, this.p.z, this.yaw, floor);
    if (!wet) player.velocity.set(Math.sin(this.yaw) * 5, 0, Math.cos(this.yaw) * 5);
    player.landed = 1;
    game.dust.land?.(player.position);
    if (wet) {
      game.dust.splash(this.p);
      game.chase.snapTo(player.position, player.yaw);
    }
    // The boat finds its own way home.
    game.boat.place(dock.x, dock.z, dock.yaw);
    if (bonus) player.cheerTime = 3;
    const words = bonus === 10 ? 'right in the middle +10' : bonus ? 'in the ring +5' : wet ? 'in the sea and were fished out' : 'wide of the ring';
    game.sides.finish(this, this.caught + bonus, `${this.caught} letter${this.caught === 1 ? '' : 's'}, landed ${words}.`);
  }

  // ---- both ways ----

  collect() {
    const { game } = this;
    for (const l of this.list) {
      if (l.taken) continue;
      if (this.phase === 'climb' && !this.stun && l.at.distanceTo(this.p) < DRAW) l.at.lerp(this.p, this.pull);
      if (l.at.distanceToSquared(this.p) > CATCH * CATCH + (this.phase === 'glide' ? 12 : 0)) continue;
      l.taken = true;
      this.caught++;
      game.audio.trick(1 + (this.caught % 8));
      game.celebration.confetti(l.at.x, l.at.y, l.at.z, 6, { x: 0, y: 1, z: 0 });
    }
  }

  showLetters() {
    this.list.forEach((l, i) => {
      this.pose.position.copy(l.at);
      this.pose.rotation.set(0, this.game.time * 1.6 + i, Math.sin(this.game.time * 2 + i) * 0.2);
      this.pose.scale.setScalar(l.taken ? 0.0001 : 1.9);
      this.pose.updateMatrix();
      this.letters.setMatrixAt(i, this.pose.matrix);
    });
    this.letters.instanceMatrix.needsUpdate = true;
  }

  show(dt, roll, pitch) {
    const { player, time } = this.game;
    player.position.copy(this.p);
    player.yaw = this.yaw;
    player.state = 'glide';
    posePerson(player.model, dt, { state: 'glide', time, stride: time * 2 });
    player.kite.visible = true;
    player.model.root.visible = true;
    player.model.root.position.copy(this.p);
    player.model.root.rotation.set(pitch, this.yaw, roll, 'YXZ');
  }

  stop() {
    if (!this.flying) return;
    this.phase = 'idle';
    this.letters.visible = this.ring.visible = false;
    for (const s of this.sparks) s.visible = false;
    this.game.player.kite.visible = false;
    this.game.player.model.root.rotation.set(0, this.yaw, 0, 'XYZ');
    this.game.chase.hold(null);
    this.game.ui.hud.chip(null);
  }

  get step() {
    if (this.phase === 'climb') return { id: 'side', text: 'Steer into the letters with [A] [D] [W] [S]. Keep clear of the bolts' };
    const away = Math.hypot(this.p.x - RING.x, this.p.z - RING.z);
    return { id: 'side', text: away < 90 && this.p.y > away * 0.42 ? 'Hold [W] to dive into the ring' : 'Glide to the gold ring. [W] dives, [S] floats' };
  }

  chaseTask() {
    const top = this.path(1);
    const goal = this.phase === 'climb' ? { kind: 'gate', name: 'The top', x: top.x, z: top.z, top: top.y + 4, unmarked: true } : { kind: 'gate', name: 'Landing ring', x: RING.x, z: RING.z, top: this.ring.position.y + 5 };
    return { task: { id: 'side:spout', kind: 'chase', title: this.title, detail: `Letters caught, plus 5 for the ring or 10 for its middle`, x: goal.x, z: goal.z }, goal, route: [] };
  }
}
