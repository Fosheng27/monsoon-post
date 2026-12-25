// Cloudhook: ride the mail kite up around the tower, through the rings, to the lamp.
import * as THREE from '../../../vendor/three.module.min.js';
import { clamp, ease, TAU } from '../../core/mathTools.js';
import { build } from './trialProps.js';

const SECONDS = 25;
const RINGS = 6;
const NEED = 3;
const WIDE = 5.4;
const HIGH = 3.6;
const RADIUS = 3;

export class KiteClimb {
  title = 'Ride the updraft';
  rule = `Fly the mail kite up to the lamp. Pass through ${NEED} of the ${RINGS} rings.`;
  keys = [['A D', 'left and right'], ['W S', 'up and down']];
  meter = 'Climb';
  sorry = 'Not enough rings. Again';
  cheer = 'Top of the tower!';

  constructor(stage) {
    this.stage = stage;
    this.rings = Array.from({ length: RINGS }, () => {
      const m = build((b) => {
        b.torus(RADIUS, 0.26, '#ffc23a', { segments: 28, glow: -0.9, dark: 0 });
        b.torus(RADIUS * 0.84, 0.07, '#fff6e4', { segments: 28, glow: -0.9, dark: 0 });
      });
      m.castShadow = false;
      stage.group.add(m);
      return m;
    });
  }

  start() {
    this.t = 0;
    this.x = this.y = this.vx = this.vy = 0;
    this.caught = 0;
    this.pop = 0;
    this.places = this.rings.map((_, i) => {
      const a = i * 2.4 + Math.random() * 1.2;
      return { t: 0.13 + (i / RINGS) * 0.84, x: Math.sin(a) * WIDE * 0.72, y: Math.cos(a) * HIGH * 0.7, state: 0 };
    });
    this.places.forEach((p, i) => {
      const here = this.path(p.t, p.x, p.y);
      this.rings[i].position.copy(here);
      this.rings[i].lookAt(this.path(p.t - 0.01, p.x, p.y));
      this.rings[i].scale.setScalar(1);
      this.rings[i].visible = true;
    });
  }

  get share() {
    return this.t;
  }

  get hint() {
    return this.caught < NEED ? `Rings ${this.caught} of ${NEED}` : `${this.caught} rings! Up you go`;
  }

  /** One turn and a half round the tower, from the grass to the gallery; x is to the flyer's right. */
  path(t, x = 0, y = 0) {
    const { spec, lampY, facing } = this.stage.tower;
    const a = facing + 0.5 + t * TAU * 1.45;
    const reach = 23 - t * 8 + x;
    const [px, pz] = [spec.x + Math.sin(a) * reach, spec.z + Math.cos(a) * reach];
    const ground = this.stage.game.field.sample(px, pz);
    return new THREE.Vector3(px, Math.max(ground + 3.8 + Math.max(0, y), spec.y + 4.5 + (lampY - spec.y) * clamp(t * 1.04) + y), pz);
  }

  play(dt, input) {
    const { game } = this.stage;
    this.vx += (input.turn * 8.5 - this.vx) * ease(4.5, dt);
    this.vy += (input.drive * 7 - this.vy) * ease(4.5, dt);
    this.x = clamp(this.x + this.vx * dt, -WIDE, WIDE);
    this.y = clamp(this.y + this.vy * dt, -HIGH, HIGH);
    this.t += dt / SECONDS;
    for (const p of this.places) {
      if (p.state || this.t < p.t) continue;
      const hit = Math.hypot(this.x - p.x, this.y - p.y) < RADIUS + 0.7;
      p.state = hit ? 1 : 2;
      if (!hit) continue;
      this.caught++;
      game.audio.trick(this.caught + 2);
      const { x, y, z } = game.player.model.root.position;
      game.celebration.confetti(x, y + 2, z, 24, { x: 0, y: 2, z: 0 });
    }
    if (this.t < 1) return null;
    return this.caught >= NEED ? 'won' : 'lost';
  }

  show(dt) {
    const { stage } = this;
    const { time } = stage.game;
    const spot = this.path(this.t, this.x, this.y);
    const ahead = this.path(this.t + 0.02, this.x, this.y);
    this.yaw = Math.atan2(ahead.x - spot.x, ahead.z - spot.z);
    stage.pose(dt, spot, this.yaw, { state: 'glide', stride: time * 2, roll: this.vx * 0.055, pitch: -this.vy * 0.04 });
    this.places.forEach((p, i) => {
      const m = this.rings[i];
      if (p.state === 1) m.scale.setScalar(m.scale.x + dt * 5);
      m.visible = p.state === 1 ? m.scale.x < 2.4 : p.state === 0;
    });
  }

  shot() {
    const eye = this.path(this.t - 0.052, this.x * 0.65, this.y * 0.65 + 2);
    const look = this.path(this.t + 0.045, this.x * 0.75 - 5, this.y * 0.75 + 1.2);
    return { eye, look, fov: 66, rate: 9 };
  }
}
