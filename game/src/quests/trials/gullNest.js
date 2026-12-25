// Gull Tooth: the lamp's wick is in the Gang's nest, under the eye of the largest gull on the island.
import * as THREE from '../../../vendor/three.module.min.js';
import { clamp, ease } from '../../core/mathTools.js';
import { build, createSign } from './trialProps.js';

const FROM = 23;
const TO = 10.6;
const CHANCES = 3;

export class GullNest {
  title = 'Steal back the wick';
  rule = 'The Gang has your wick in its nest. Creep up while Big Mother sleeps. Stand still when she looks!';
  keys = [['W', 'hold to sneak'], ['', 'let go to freeze']];
  meter = 'To the nest';
  sorry = 'SQUAWK! She threw you out';
  cheer = 'Got it! Run!';

  constructor(stage) {
    this.stage = stage;
    this.nest = stage.at(0.4, 9.2);
    const y = Math.max(this.nest.y, stage.at(-2, 8).y);
    this.gull = new THREE.Group();
    this.gull.add(build((b) => {
      b.ball(1.5, '#fbfaf4', { y: 1.5, sy: 0.95, sz: 1.2, dark: 0.25 });
      for (const s of [-1, 1]) b.ball(1.1, '#93a4b4', { x: s * 1.05, y: 1.6, z: -0.35, sx: 0.35, sy: 0.75, sz: 1.35, dark: 0.2 });
      b.torus(1.75, 0.42, '#a5763c', { y: 0.25, rx: Math.PI / 2, segments: 14, sides: 5 });
      b.torus(1.6, 0.3, '#c79257', { y: 0.55, rx: Math.PI / 2, segments: 11, sides: 5 });
    }));
    this.head = new THREE.Group();
    this.head.position.set(0, 2.75, 0.85);
    this.head.add(build((b) => {
      b.ball(0.78, '#fbfaf4', { dark: 0.1 });
      b.cone(0.26, 0.95, '#f2a33a', { z: 0.6, y: -0.08, rx: Math.PI / 2 + 0.12, dark: 0 });
      b.box(1.0, 0.36, 0.86, '#d8432f', { y: 0.42, z: 0 });
      b.box(0.8, 0.08, 0.7, '#d8432f', { y: 0.4, z: 0.62 });
    }));
    const eyes = (open) => build((b) => {
      for (const s of [-1, 1]) {
        if (open) {
          b.ball(0.24, '#fff6a8', { x: s * 0.42, y: 0.16, z: 0.56, glow: -1, dark: 0 });
          b.ball(0.12, '#1b2430', { x: s * 0.46, y: 0.16, z: 0.76, dark: 0 });
        } else b.box(0.34, 0.06, 0.08, '#1b2430', { x: s * 0.4, y: 0.12, z: 0.68, ry: s * 0.4 });
      }
    });
    this.open = eyes(true);
    this.shut = eyes(false);
    this.head.add(this.open, this.shut);
    this.gull.add(this.head);
    this.gull.position.set(this.nest.x, y, this.nest.z);
    this.gull.rotation.y = stage.tower.facing;
    this.gull.scale.setScalar(1.15);
    // The wick: a fat red coil on a stick, in front of the nest.
    this.wick = build((b) => {
      b.beam([0, 0, 0], [0, 1.1, 0], 0.05, '#7a4526');
      for (let i = 0; i < 4; i++) b.torus(0.2, 0.08, '#fff6e4', { y: 1 + i * 0.13, rx: Math.PI / 2, segments: 10, glow: -0.3 });
      b.ball(0.12, '#ff7a1e', { y: 1.56, glow: -1.5 });
    });
    const w = stage.at(0.4, TO - 0.6);
    this.wick.position.copy(w);
    this.signs = { sleep: createSign('Z', { back: null, color: '#fff6e4', size: 1.3 }), warn: createSign('?', { back: '#ffd45e', size: 1.3 }), look: createSign('!', { back: '#e4573d', color: '#fff', size: 1.6 }) };
    for (const s of Object.values(this.signs)) {
      s.position.set(0.4, 4.7, 0.6);
      this.gull.add(s);
    }
    stage.group.add(this.gull, this.wick);
    this.riders = stage.game.gang.riders;
    this.riders.forEach((r, i) => {
      const p = stage.at([-5, 5.2, 7][i], [10, 9.5, 12][i]);
      Object.assign(r, { x: p.x, z: p.z, yaw: stage.tower.facing + [0.7, -0.6, -0.9][i], speed: 0, stagger: 0, signal: 0, spin: 0, wobble: 0, cheer: 0, hop: 0, hopV: 0, away: 0, lane: 0, wantLane: 0 });
      r.root.visible = true;
      r.parcel.visible = false;
    });
  }

  start() {
    this.out = FROM;
    this.speed = 0;
    this.chances = CHANCES;
    this.mood = 'sleep';
    this.clock = 2.2;
    this.dash = 0;
  }

  get share() {
    return clamp((FROM - this.out) / (FROM - TO));
  }

  get hint() {
    const hearts = '\u2665'.repeat(this.chances);
    return { sleep: `${hearts}  Zzz... sneak now!`, warn: `${hearts}  Wait...`, look: `${hearts}  FREEZE!` }[this.mood];
  }

  get low() {
    return this.mood === 'look';
  }

  turnMood(mood, seconds) {
    this.mood = mood;
    this.clock = seconds;
  }

  play(dt, input) {
    const { audio } = this.stage.game;
    this.clock -= dt;
    if (this.clock <= 0) {
      if (this.mood === 'sleep') {
        this.turnMood('warn', 0.75);
        audio.tone(620, 0, 0.12, 0.2, 'triangle');
      } else if (this.mood === 'warn') {
        this.turnMood('look', 1 + Math.random() * 0.6);
        audio.tone(980, 0, 0.2, 0.25, 'square', 1.2);
      } else this.turnMood('sleep', 1.7 + Math.random() * 1.5);
    }
    const go = input.drive > 0;
    this.speed += ((go ? 2.1 : 0) - this.speed) * ease(go ? 5 : 14, dt);
    this.out -= this.speed * dt;
    if (this.mood === 'look' && this.speed > 0.7) {
      this.chances--;
      audio.squawk();
      for (const r of this.riders) r.startle(0.6);
      if (this.chances <= 0) return 'lost';
      this.out = Math.min(FROM, this.out + 3.5);
      this.speed = 0;
      this.turnMood('sleep', 2.4);
      this.stage.panel.flash('Spotted! Back a few steps');
    }
    if (this.out > TO) return null;
    audio.cackle();
    this.wick.visible = false;
    for (const r of this.riders) r.startle(0.9);
    return 'won';
  }

  show(dt) {
    const { stage } = this;
    const { time } = stage.game;
    const awake = this.mood === 'look';
    this.open.visible = awake || this.mood === 'warn';
    this.shut.visible = !this.open.visible;
    this.nod = (this.nod ?? 0) + ((awake ? 0 : this.mood === 'warn' ? 0.25 : 0.75) - (this.nod ?? 0)) * ease(9, dt);
    this.head.rotation.set(this.nod, awake ? Math.sin(time * 9) * 0.12 : 0, Math.sin(time * 1.5) * 0.05 * this.nod);
    this.head.position.y = 2.75 - this.nod * 0.5 + (awake ? 0.25 : 0);
    for (const [mood, s] of Object.entries(this.signs)) s.visible = mood === this.mood;
    this.signs.sleep.position.y = 4.4 + (time % 1.4) * 0.6;
    if (this.stage.phase === 'won') this.out += dt * 7;
    this.stride = (this.stride ?? 0) + dt * (this.stage.phase === 'won' ? 9 : this.speed * 3);
    const running = this.stage.phase === 'won';
    stage.pose(dt, stage.at(0.4, this.out), stage.towardDoor + (running ? Math.PI : 0), { speed: running ? 7 : this.speed, stride: this.stride, pitch: running ? 0 : 0.16 });
    this.riders.forEach((r, i) => r.update(dt, time + i));
  }

  end() {
    for (const r of this.riders) r.root.visible = false;
  }

  shot() {
    const { stage } = this;
    const eye = stage.at(-2.2, this.out + 6.6);
    const me = stage.at(0.4, this.out);
    eye.y = Math.max(eye.y + 1.2, me.y + 2.3);
    const look = stage.at(0.6, Math.min(this.out - 5, 10));
    look.y = this.gull.position.y + 1.2;
    return { eye, look, fov: 54, rate: 5 };
  }
}
