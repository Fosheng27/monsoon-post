// Farewell: fire on the bow, reefs on every side, and a jetty at the end of them.
import * as THREE from '../../../vendor/three.module.min.js';
import { clamp, ease } from '../../core/mathTools.js';
import { drawBoat } from '../../actors/boat.js';
import { build, Flame } from './trialProps.js';

const LENGTH = 250;
const WIDE = 10;
const SPEED = 10.5;
const GAP = 24;

export class ReefRun {
  title = 'Fire through the reefs';
  rule = 'Bring the fire in by sea. Steer between the rocks: three knocks and it goes out.';
  keys = [['A D', 'steer']];
  meter = 'Fire';
  sorry = 'Splash! Again';
  cheer = 'Fire ashore!';

  constructor(stage) {
    this.stage = stage;
    this.lane();
    this.boat = build((b) => drawBoat(b, { hull: '#2b8f8a', trim: '#fff1d2', canopy: null }));
    this.flame = new Flame(this.boat, 0.85);
    this.flame.root.position.set(0, 1.5, 2.6);
    this.boat.add(build((b) => {
      b.beam([0, 0.6, 2.6], [0, 1.35, 2.6], 0.07, '#39424c');
      b.tube(0.24, 0.42, 0.3, '#39424c', { y: 1.3, z: 2.6, sides: 8 });
    }));
    this.rocks = [];
    for (let i = 0; i < 30; i++) {
      const m = build((b) => {
        b.rock(1.75, '#5b6672', { sy: 1.25, seed: i % 5, dark: 0.45 });
        b.rock(1.1, '#6d7884', { x: 1.1, z: 0.5, y: -0.2, seed: (i + 2) % 5, dark: 0.45 });
        b.torus(2.3, 0.2, '#f4fdff', { rx: Math.PI / 2, y: 0.05, segments: 14, glow: -0.3 });
      });
      stage.group.add(m);
      this.rocks.push(m);
    }
    stage.group.add(this.boat);
  }

  /** The straightest deep water leading to this island. */
  lane() {
    const { field } = this.stage.game;
    const { x, z } = this.stage.tower.spec;
    let best = -Infinity;
    for (let k = 0; k < 48; k++) {
      const a = (k / 48) * Math.PI * 2;
      const [sin, cos] = [Math.sin(a), Math.cos(a)];
      let shore = 30;
      while (shore < 160 && field.sample(x + sin * shore, z + cos * shore) > -1.6) shore += 4;
      let shallow = 0;
      for (let d = shore; d < shore + LENGTH; d += 10) for (const w of [-WIDE, 0, WIDE]) shallow += Math.max(0, field.sample(x + sin * d + cos * w, z + cos * d - sin * w) + 2);
      const score = -shallow * 5 - shore;
      if (score > best) {
        best = score;
        Object.assign(this, { sin, cos, shore, yaw: a + Math.PI });
      }
    }
  }

  spot(right, toGo) {
    const { x, z } = this.stage.tower.spec;
    const d = this.shore + toGo;
    return new THREE.Vector3(x + this.sin * d + this.cos * right, 0, z + this.cos * d - this.sin * right);
  }

  start() {
    this.toGo = LENGTH;
    this.x = this.v = 0;
    this.fire = 1;
    this.shake = 0;
    let gap = 0;
    const rows = [];
    for (let d = LENGTH - 48; d > 22; d -= GAP) {
      // Each gap lies within easy reach of the last one.
      gap = clamp(gap + (Math.random() < 0.5 ? -1 : 1) * (4 + Math.random() * 4.5), -WIDE * 0.72, WIDE * 0.72);
      for (const x of [-10.5, -5.5, -0.5, 4.5, 9.5]) if (Math.abs(x + 0.5 - gap) > 4.1) rows.push({ x: x + 0.5 + Math.random(), d: d + Math.random() * 4 });
    }
    this.reef = rows.slice(0, this.rocks.length);
    this.rocks.forEach((m, i) => {
      const r = this.reef[i];
      m.visible = !!r;
      if (!r) return;
      r.hit = false;
      m.position.copy(this.spot(r.x, r.d));
      m.rotation.y = i * 1.3;
    });
  }

  get share() {
    return this.fire;
  }

  get low() {
    return this.fire < 0.4;
  }

  get hint() {
    return `${Math.max(0, Math.round(this.toGo))} m to the jetty`;
  }

  play(dt, input) {
    const { audio } = this.stage.game;
    this.v += (input.turn * 10.5 - this.v) * ease(input.turn ? 3.4 : 2.4, dt);
    this.x += this.v * dt;
    if (Math.abs(this.x) > WIDE + 1) {
      this.x = clamp(this.x, -WIDE - 1, WIDE + 1);
      this.v = 0;
    }
    this.toGo -= SPEED * dt;
    this.fire = Math.min(1, this.fire + dt * 0.012);
    for (const r of this.reef) {
      if (r.hit || Math.abs(r.d - this.toGo) > 3 || Math.abs(r.x - this.x) > 2.35) continue;
      r.hit = true;
      this.fire -= 0.36;
      this.v = Math.sign(this.x - r.x || 1) * 8;
      this.shake = 1;
      audio.thud(9);
      audio.burst(1800, 0.7, 0.4);
    }
    if (this.fire <= 0) return 'lost';
    return this.toGo <= 4 ? 'won' : null;
  }

  show(dt) {
    const { stage } = this;
    const { game } = stage;
    const p = this.spot(this.x, this.toGo);
    p.y = game.world.water.heightAt(p.x, p.z);
    this.shake = Math.max(0, this.shake - dt * 1.7);
    this.boat.position.copy(p);
    this.boat.rotation.set(Math.sin(game.time * 1.7) * 0.03 - 0.05, this.yaw - this.v * 0.045, this.v * 0.022 + Math.sin(game.time * 22) * this.shake * 0.14, 'YXZ');
    this.flame.update(game.time, clamp(this.fire), this.v * 0.05);
    const seat = new THREE.Vector3(0, -0.22, -1.25).applyEuler(this.boat.rotation).add(p);
    stage.pose(dt, seat, this.boat.rotation.y, { state: 'sail', steer: this.v * 0.08, roll: this.boat.rotation.z, cheer: stage.phase === 'won' ? 1 : 0 });
    for (const m of this.rocks) m.position.y = game.world.water.heightAt(m.position.x, m.position.z) * 0.3;
  }

  shot() {
    const eye = this.spot(this.x * 0.75, this.toGo + 12.5);
    eye.y = 6.2;
    const look = this.spot(this.x * 0.85, this.toGo - 13);
    look.y = -0.8;
    return { eye, look, fov: 60, rate: 9 };
  }
}
