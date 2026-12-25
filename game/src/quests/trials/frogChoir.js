// Reedwick: four large frogs who will only light the way for someone who can sing along.
import * as THREE from '../../../vendor/three.module.min.js';
import { ease } from '../../core/mathTools.js';
import { build, createGlow, createSign } from './trialProps.js';

const FROGS = [
  { key: 'W', codes: ['KeyW', 'ArrowUp'], x: 0, out: 10.6, color: '#e4573d', note: 523 },
  { key: 'A', codes: ['KeyA', 'ArrowLeft'], x: -3.2, out: 13.4, color: '#3f8fd8', note: 392 },
  { key: 'S', codes: ['KeyS', 'ArrowDown'], x: 0, out: 16.4, color: '#ffc23a', note: 294 },
  { key: 'D', codes: ['KeyD', 'ArrowRight'], x: 3.2, out: 13.4, color: '#4fae5a', note: 440 },
];
const ROUNDS = [3, 4, 5];

function drawFrog(b, color) {
  b.ball(0.95, color, { y: 0.72, sy: 0.72, sz: 1.05, dark: 0.3 });
  b.ball(0.78, '#fff1d2', { y: 0.55, z: 0.36, sy: 0.6, sz: 0.85, dark: 0.1 });
  b.box(1, 0.05, 0.06, '#2a2f3a', { y: 0.86, z: 1.0 });
  for (const s of [-1, 1]) {
    b.ball(0.3, color, { x: s * 0.46, y: 1.38, z: 0.36, dark: 0 });
    b.ball(0.2, '#fffaf0', { x: s * 0.48, y: 1.42, z: 0.54, dark: 0 });
    b.ball(0.11, '#16202c', { x: s * 0.48, y: 1.43, z: 0.7, dark: 0 });
    b.ball(0.46, color, { x: s * 0.9, y: 0.36, z: -0.2, sy: 0.8, sz: 1.3, dark: 0.3 });
    b.box(0.5, 0.12, 0.6, color, { x: s * 0.78, y: 0.02, z: 0.72 });
  }
}

export class FrogChoir {
  title = 'The frog choir';
  rule = 'Watch the frogs sing. Then sing it back in the same order.';
  keys = [['W A S D', 'the four frogs']];
  meter = 'Song';
  sorry = 'Wrong frog! They sing it again';
  cheer = 'Bravo! A standing croak';

  constructor(stage) {
    this.stage = stage;
    const middle = stage.at(0, 13.2);
    this.level = Math.max(middle.y, ...FROGS.map((f) => stage.at(f.x, f.out).y)) + 0.12;
    const pond = build((b) => {
      b.tube(6.4, 6.2, 0.1, '#1f8f9a', { sides: 26, dark: 0 });
      b.torus(6.3, 0.35, '#8a7a5a', { rx: Math.PI / 2, y: 0.02, segments: 26 });
      for (let i = 0; i < 9; i++) b.tube(0.05, 0.03, 1.6 + (i % 3) * 0.6, '#5f8f3a', { x: Math.sin(i * 0.7 + 2.2) * 6.2, z: Math.cos(i * 0.7 + 2.2) * -6.2, sides: 5 });
    });
    pond.position.set(middle.x, this.level - 0.1, middle.z);
    pond.rotation.y = stage.tower.facing;
    stage.group.add(pond);
    this.frogs = FROGS.map((f) => {
      const root = new THREE.Group();
      const p = stage.at(f.x, f.out);
      root.position.set(p.x, this.level, p.z);
      root.rotation.y = stage.tower.facing;
      const pad = build((b) => b.tube(1.5, 1.5, 0.08, '#4f9a4a', { sides: 14, dark: 0 }));
      const body = build((b) => drawFrog(b, f.color));
      const throat = build((b) => b.ball(0.6, '#fff1d2', { detail: 12, glow: -0.8, dark: 0 }));
      throat.position.set(0, 0.62, 0.95);
      const light = createGlow(f.color, 5);
      light.position.set(0, 1.3, 0.6);
      const sign = createSign(f.key, { size: 0.95 });
      sign.position.y = 2.3;
      root.add(pad, body, throat, light, sign);
      stage.group.add(root);
      return { ...f, root, body, throat, light, sing: 0 };
    });
  }

  start() {
    // A wrong note costs a try, but never the verses already sung.
    this.round ??= 0;
    this.compose();
  }

  compose() {
    this.song = [];
    while (this.song.length < ROUNDS[this.round]) {
      const next = Math.floor(Math.random() * 4);
      if (next !== this.song.at(-1)) this.song.push(next);
    }
    this.listening = true;
    this.index = 0;
    this.clock = 0.7;
  }

  get share() {
    return (this.round + (this.listening ? 0 : this.index / this.song.length)) / ROUNDS.length;
  }

  get hint() {
    return this.listening ? 'Listen...' : `Your turn! ${this.index} of ${this.song.length}`;
  }

  croak(i) {
    const f = this.frogs[i];
    const { audio } = this.stage.game;
    f.sing = 1;
    audio.tone(f.note, 0, 0.34, 0.3, 'triangle', 0.96);
    audio.tone(f.note / 2, 0, 0.26, 0.16, 'sawtooth', 0.9);
  }

  play(dt, input) {
    this.clock -= dt;
    if (this.listening) {
      if (this.clock > 0) return null;
      if (this.index < this.song.length) {
        this.croak(this.song[this.index++]);
        this.clock = 0.62 - this.round * 0.05;
      } else {
        this.listening = false;
        this.index = 0;
      }
      return null;
    }
    if (this.next) {
      if (this.clock > 0) return null;
      this.next = false;
      if (++this.round >= ROUNDS.length) return 'won';
      this.compose();
      return null;
    }
    const pick = this.frogs.findIndex((f) => f.codes.some((c) => input.hit(c)));
    if (pick < 0) return null;
    this.croak(pick);
    if (pick !== this.song[this.index]) return 'lost';
    if (++this.index === this.song.length) {
      this.next = true;
      this.clock = 0.6;
    }
    return null;
  }

  show(dt) {
    const { stage } = this;
    const { time } = stage.game;
    for (const f of this.frogs) {
      f.sing = Math.max(0, f.sing - dt * 2.3);
      const s = Math.sin(Math.min(1, f.sing) * Math.PI);
      f.throat.scale.setScalar(0.35 + s * 1.05);
      f.light.material.opacity = f.sing > 0 ? 0.35 + s * 0.6 : 0;
      f.body.scale.set(1 + s * 0.12, 1 + s * 0.2 + Math.sin(time * 2 + f.x) * 0.015, 1 + s * 0.12);
      f.root.position.y = this.level + s * 0.35;
    }
    this.arm = (this.arm ?? 0) + ((this.listening ? 0 : 1) - (this.arm ?? 0)) * ease(5, dt);
    const spot = stage.at(-5.2, 17.5);
    spot.y = Math.max(spot.y, this.level - 0.2);
    stage.pose(dt, spot, stage.towardDoor + 0.55, { wave: this.arm > 0.5 ? 1 : 0, cheer: stage.phase === 'won' ? 1 : 0 });
  }

  shot(time) {
    const { stage } = this;
    const eye = stage.at(Math.sin(time * 0.3) * 0.5, 22.6);
    eye.y = this.level + 6.4;
    const look = stage.at(0, 12.9);
    look.y = this.level + 0.9;
    return { eye, look, fov: 50, rate: 5 };
  }
}
