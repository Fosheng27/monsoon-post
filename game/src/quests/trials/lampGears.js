// Brasshand: three big brass wheels that turn the lamp, and are heavy enough to have opinions.
import * as THREE from '../../../vendor/three.module.min.js';
import { ease, TAU, wrapAngle } from '../../core/mathTools.js';
import { build, createGlow } from './trialProps.js';

const LIMIT = 30;
const NEAR = 0.2;
const HOLD = 0.7;
/** The slip is how hard each wheel tries to roll back by itself, radians a second. */
const WHEELS = [{ x: -3.35, y: 2.2, r: 1.45, teeth: 12, slip: 0 }, { x: 0, y: 3.15, r: 1.9, teeth: 16, slip: 0.6 }, { x: 3.35, y: 2.2, r: 1.45, teeth: 12, slip: -1 }];

function drawWheel(b, { r, teeth }) {
  b.torus(r * 0.86, r * 0.16, '#d8a03a', { segments: 30, sides: 8 });
  b.tube(r * 0.24, r * 0.24, 0.4, '#8a5a24', { rx: Math.PI / 2, z: -0.18 });
  for (let i = 0; i < teeth; i++) {
    const a = (i / teeth) * TAU;
    b.box(r * 0.2, r * 0.2, 0.3, '#d8a03a', { x: Math.sin(a) * r, y: Math.cos(a) * r - r * 0.1, rz: 0, dark: 0 });
  }
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU + 0.3;
    b.beam([0, 0, 0], [Math.sin(a) * r * 0.82, Math.cos(a) * r * 0.82, 0], 0.09, '#b98028');
  }
  // The hand that has to find its mark.
  b.beam([0, 0, 0.24], [0, r * 0.78, 0.24], 0.11, '#e4573d', { glow: -0.4 });
  b.cone(0.26, 0.5, '#e4573d', { y: r * 0.72, z: 0.24, glow: -0.4 });
}

export class LampGears {
  title = 'The brass clockwork';
  rule = 'Turn each wheel until the red hand rests in the glowing mark, and keep it there.';
  keys = [['A D', 'turn the wheel']];
  meter = 'Clockwork';
  sorry = 'Out of time! Again';
  cheer = 'Tick, tock, turning!';

  constructor(stage) {
    this.stage = stage;
    this.root = new THREE.Group();
    this.root.position.copy(stage.at(0, 7.5));
    this.root.rotation.y = stage.tower.facing;
    this.root.add(build((b) => {
      b.box(10.4, 5.4, 0.3, '#23465a', { y: 0.1, z: -0.5 });
      b.box(10.8, 0.3, 0.5, '#8a5a24', { y: 5.4, z: -0.5 });
      b.box(10.8, 0.35, 0.9, '#8a5a24', { y: 0, z: -0.4 });
      for (const s of [-1, 1]) b.box(0.35, 5.6, 0.5, '#8a5a24', { x: s * 5.25, z: -0.5 });
    }));
    this.wheels = WHEELS.map((w) => {
      const gear = build((b) => drawWheel(b, w));
      gear.position.set(w.x, w.y, 0);
      const mark = new THREE.Group();
      mark.position.set(w.x, w.y, 0.1);
      // On the rim itself, where the hand will point, and never out on the frame.
      const wedge = build((b) => {
        for (let i = -3; i <= 3; i++) b.box(0.24, 0.46, 0.12, '#fff3a0', { x: Math.sin(i * 0.08) * w.r * 0.9, y: Math.cos(i * 0.08) * w.r * 0.9 - 0.23, z: 0.3, glow: -1.3, dark: 0 });
      });
      const light = createGlow('#ffd45e', 2.2);
      light.position.set(0, w.r * 0.9, 0.5);
      mark.add(wedge, light);
      const lamp = createGlow('#7dff9a', 3.4);
      lamp.position.set(w.x, w.y, 0.6);
      this.root.add(gear, mark, lamp);
      return { ...w, gear, mark, lamp };
    });
    stage.group.add(this.root);
  }

  start() {
    this.clock = LIMIT;
    this.now = 0;
    this.done = false;
    this.speed = 0;
    this.rest = 0;
    this.wheels.forEach((w, i) => {
      // Never the way it rolls by itself.
      w.goal = (w.slip > 0 || (!w.slip && i % 2 === 0) ? -1 : 1) * (0.75 + Math.random() * 0.8);
      w.angle = 0;
      w.locked = false;
      w.mark.rotation.z = -w.goal;
    });
  }

  get share() {
    return this.done ? 1 : (this.now + Math.min(1, this.rest / HOLD) * 0.9) / 3;
  }

  get hint() {
    return `${Math.ceil(this.clock)} s   ${this.rest > 0.05 ? 'Hold it there...' : `Wheel ${Math.min(3, this.now + 1)} of 3`}`;
  }

  get low() {
    return this.clock < 10;
  }

  play(dt, input) {
    const { audio } = this.stage.game;
    this.clock -= dt;
    const w = this.wheels[this.now];
    const off = wrapAngle(w.goal - w.angle);
    // Close to the mark the wheel drops into a soft notch, so tiny corrections are never needed.
    const notch = Math.abs(off) < NEAR * 1.7 && !input.turn ? off * 5 : 0;
    this.speed += (input.turn * 2.1 + (notch || w.slip) - this.speed) * ease(input.turn ? 3.2 : 5, dt);
    const before = Math.floor(w.angle * 3);
    w.angle += this.speed * dt;
    if (Math.floor(w.angle * 3) !== before) audio.tone(170, 0, 0.05, 0.12, 'square', 0.7);
    this.rest = Math.abs(off) < NEAR ? this.rest + dt : 0;
    if (this.rest > HOLD) {
      w.locked = true;
      w.angle = w.goal;
      this.rest = this.speed = 0;
      audio.clonk();
      audio.star(this.now);
      if (++this.now === 3) {
        this.now = 2;
        this.done = true;
        return 'won';
      }
    }
    return this.clock <= 0 ? 'lost' : null;
  }

  show(dt) {
    const { stage } = this;
    const { time } = stage.game;
    this.wheels.forEach((w, i) => {
      w.gear.rotation.z = -w.angle;
      w.mark.visible = !w.locked && i === this.now;
      w.mark.children[1].material.opacity = 0.5 + Math.sin(time * 6) * 0.3;
      w.lamp.material.opacity = w.locked ? 0.75 : i === this.now ? Math.min(0.5, this.rest) : 0;
      w.gear.scale.setScalar(i === this.now && !w.locked ? 1 + Math.sin(time * 5) * 0.012 : 1);
    });
    const w = this.wheels[this.now];
    this.step = (this.step ?? w.x) + (w.x - (this.step ?? w.x)) * ease(4, dt);
    const spot = stage.at(this.step - 1.7, 9.2);
    stage.pose(dt, spot, stage.towardDoor, { state: 'glide', stride: w.angle * 3, cheer: stage.phase === 'won' ? 1 : 0 });
    stage.game.player.kite.visible = false;
  }

  shot() {
    const eye = this.stage.at(0.8, 18.6);
    const look = this.stage.at(0, 7.5);
    const y = this.root.position.y;
    eye.y = Math.max(eye.y + 1, y + 3.6);
    look.y = y + 2.35;
    return { eye, look, fov: 44, rate: 5 };
  }
}
