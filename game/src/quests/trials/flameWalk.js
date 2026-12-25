// Old Tallow: carry a naked flame to the door through a gusty wind, umbrella on the side it blows from.
import * as THREE from '../../../vendor/three.module.min.js';
import { clamp, ease } from '../../core/mathTools.js';
import { materials } from '../../core/materials.js';
import { build, Flame } from './trialProps.js';

const FROM = 25;
const TO = 7.4;
const WARN = 0.95;
const BLOW = 1.15;

export class FlameWalk {
  title = 'Shield the flame';
  rule = 'The wind wants your flame. Hold the umbrella on the side it blows from.';
  keys = [['A', 'umbrella left'], ['D', 'umbrella right']];
  meter = 'Flame';
  sorry = 'Out it goes! Again';
  cheer = 'Still burning!';

  constructor(stage) {
    this.stage = stage;
    this.flame = new Flame(stage.group, 0.62);
    this.torch = build((b) => b.beam([0, -1.15, 0], [0, 0.04, 0], 0.045, '#7a4526'));
    this.umbrella = build((b) => {
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const n = ((i + 1) / 8) * Math.PI * 2;
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0.5, 0, Math.cos(n) * 1.25, 0, Math.sin(n) * 1.25, Math.cos(a) * 1.25, 0, Math.sin(a) * 1.25], 3));
        g.computeVertexNormals();
        b.add(g, i % 2 ? '#ffd45e' : '#e4573d', { dark: 0 });
      }
      b.beam([0, 0.6, 0], [0, -1, 0], 0.03, '#7a4526');
    }, materials.fronds);
    // Streaks of wind and torn leaves, all blowing the same way.
    this.wind = new THREE.Group();
    this.streaks = Array.from({ length: 26 }, (_, i) => {
      const leaf = i % 3 === 0;
      const m = build((b) => b.box(leaf ? 0.3 : 2.4, leaf ? 0.03 : 0.035, leaf ? 0.2 : 0.035, leaf ? '#8fc24a' : '#f2fbff', { glow: leaf ? 0 : -0.7, dark: 0 }));
      m.castShadow = false;
      this.wind.add(m);
      return { m, leaf, k: i / 26, up: 0.3 + ((i * 0.37) % 1) * 3.2, along: ((i * 0.61) % 1) * 9 - 3 };
    });
    stage.group.add(this.torch, this.umbrella, this.wind);
  }

  start() {
    this.out = FROM;
    this.fire = 1;
    this.held = 0;
    this.gust = 0;
    this.clock = 0.4;
    this.side = Math.random() < 0.5 ? -1 : 1;
    this.count = 0;
    this.phase = 'calm';
    this.pace = 0;
  }

  get share() {
    return this.fire;
  }

  get low() {
    return this.fire < 0.4;
  }

  get hint() {
    if (this.phase === 'calm') return '';
    // Three gusts with a prompter; after that the leaves say it.
    if (this.count > (this.phase === 'warn' ? 2 : 3)) return 'Watch the leaves!';
    return this.side < 0 ? '\u25c0 Wind from the left! Hold A' : 'Wind from the right! Hold D \u25b6';
  }

  play(dt, input) {
    const { audio } = this.stage.game;
    this.wish = input.turn;
    this.clock -= dt;
    if (this.clock <= 0) {
      if (this.phase === 'calm') {
        this.phase = 'warn';
        this.clock = WARN - Math.min(this.count, 5) * 0.05;
        this.side = Math.random() < 0.62 ? -this.side : this.side;
        audio.burst(900, 0.7, 0.16, 'bandpass');
      } else if (this.phase === 'warn') {
        this.phase = 'blow';
        this.clock = BLOW;
        this.count++;
        audio.burst(1300, 1.2, 0.5, 'bandpass');
      } else {
        this.phase = 'calm';
        this.clock = 0.55;
        if (this.safe) audio.trick(Math.min(8, this.count));
      }
    }
    const covered = Math.sign(this.held) === this.side && Math.abs(this.held) > 0.45;
    this.safe = covered;
    if (this.phase === 'blow' && !covered) this.fire -= dt * 0.62;
    else this.fire = Math.min(1, this.fire + dt * 0.07);
    const pace = this.phase === 'blow' ? (covered ? 0.75 : 0.25) : 1.15;
    this.pace += (pace - this.pace) * ease(5, dt);
    this.out -= this.pace * dt;
    if (this.fire <= 0) return 'lost';
    return this.out < TO ? 'won' : null;
  }

  show(dt, playing) {
    const { stage } = this;
    const { time } = stage.game;
    this.held += ((playing ? this.wish ?? 0 : 0) - this.held) * ease(11, dt);
    this.gust += ((this.phase === 'blow' ? 1 : this.phase === 'warn' ? 0.3 : 0) - this.gust) * ease(7, dt);
    const spot = stage.at(0, this.out);
    const yaw = stage.towardDoor;
    this.stride = (this.stride ?? 0) + dt * (playing ? this.pace : 0) * 2.6;
    stage.pose(dt, spot, yaw, { speed: playing ? this.pace * 1.6 : 0, stride: this.stride, roll: -this.side * this.gust * 0.12, cheer: stage.phase === 'won' ? 1 : 0 });
    const hand = stage.at(0.42, this.out - 0.35);
    this.torch.position.set(hand.x, spot.y + 1.95, hand.z);
    this.flame.root.position.set(hand.x, spot.y + 2, hand.z);
    this.flame.root.rotation.y = yaw;
    const shield = Math.sign(this.held) === this.side && Math.abs(this.held) > 0.45;
    this.flame.update(time, clamp(this.fire), (shield ? 0.15 : 0.95) * this.gust * this.side);
    const cover = stage.at(this.held * 1.15 + 0.1, this.out - 0.25);
    this.umbrella.position.set(cover.x, spot.y + 2.35 - Math.abs(this.held) * 0.3, cover.z);
    this.umbrella.rotation.set(0, yaw, this.held * 1.05, 'YXZ');
    this.wind.position.copy(spot);
    this.wind.rotation.y = yaw + Math.PI;
    for (const s of this.streaks) {
      const t = (s.k + time * (0.35 + this.gust * 1.3)) % 1;
      s.m.visible = this.gust > 0.12 || s.leaf;
      s.m.position.set(-this.side * (t * 14 - 7) * -1, s.up + Math.sin(t * 9 + s.k * 9) * 0.25, s.along);
      if (s.leaf) s.m.rotation.set(time * 7 + s.k * 9, time * 5, 0);
      s.m.scale.setScalar(s.leaf ? 1 : 0.3 + this.gust);
    }
  }

  shot() {
    const { stage } = this;
    const eye = stage.at(-1.5, this.out + 6.4);
    const me = stage.at(0, this.out);
    eye.y = Math.max(eye.y + 1.2, me.y + 2.5);
    const look = stage.at(0.1, this.out - 7);
    look.y = me.y + 2.1;
    return { eye, look, fov: 58, rate: 5 };
  }
}
