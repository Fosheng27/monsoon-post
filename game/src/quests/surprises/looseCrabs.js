// Eleven live crabs, one lid. They climb out and pinch the wheel until they are shaken back.
import * as THREE from '../../../vendor/three.module.min.js';
import { clamp, ease } from '../../core/mathTools.js';
import { materials } from '../../core/materials.js';
import { MeshBuilder } from '../../core/meshBuilder.js';

const CRABS = 3;
const SHAKES = 2;
const SEATS = [[-0.45, 2.02, 0.95], [0.42, 1.12, 1.95], [0.1, 2.02, 0.55]];

function drawCrab(b) {
  b.ball(0.24, '#e4573d', { sy: 0.62, sz: 0.8, dark: 0.2 });
  for (const s of [-1, 1]) {
    b.ball(0.12, '#ff7a4a', { x: s * 0.36, y: 0.1, z: 0.2, dark: 0 });
    b.cone(0.07, 0.2, '#ff7a4a', { x: s * 0.38, y: 0.16, z: 0.26, rz: s * -0.4 });
    b.beam([s * 0.18, 0, 0.1], [s * 0.36, 0.1, 0.2], 0.04, '#e4573d');
    b.beam([s * 0.08, 0.1, 0.14], [s * 0.1, 0.28, 0.18], 0.02, '#e4573d');
    b.ball(0.06, '#fffaf0', { x: s * 0.1, y: 0.3, z: 0.19, dark: 0 });
    b.ball(0.035, '#16202c', { x: s * 0.1, y: 0.3, z: 0.24, dark: 0 });
    for (const z of [-0.12, 0.02]) b.beam([s * 0.18, -0.02, z], [s * 0.38, -0.14, z], 0.03, '#c8432c');
  }
}

export class LooseCrabs {
  constructor(game) {
    this.game = game;
    this.on = false;
    this.pull = 0;
    this.crabs = Array.from({ length: CRABS }, () => {
      const b = new MeshBuilder();
      drawCrab(b);
      const m = b.mesh(materials.solid);
      m.scale.setScalar(1.5);
      m.visible = false;
      game.van.body.add(m);
      return m;
    });
  }

  reset() {
    if (this.on) this.game.ui.hud.chip(null);
    this.on = false;
    this.pull = 0;
    this.wait = 7;
    this.escapes = 0;
    this.tidy = true;
    for (const m of this.crabs) m.visible = false;
  }

  get step() {
    return this.on ? { id: 'crabs', text: 'Crabs on the loose! Wiggle [A] [D] to shake them back in' } : null;
  }

  arrived() {
    return this.escapes && this.tidy ? { coins: 20, text: 'All crabs aboard' } : null;
  }

  escape() {
    this.on = true;
    this.escapes++;
    this.time = 0;
    this.left = CRABS;
    this.shakes = 0;
    this.lastTurn = 0;
    this.nip = 0.8;
    this.crabs.forEach((m, i) => {
      m.visible = true;
      m.position.set(...SEATS[i]);
      m.userData.fly = 0;
    });
    const { audio, ui } = this.game;
    audio.clonk();
    ui.hud.banner('Crabs!', 'The lid is off. Wiggle left and right to shake them back in.');
  }

  shake(times) {
    const { game } = this;
    this.shakes += times;
    game.audio.trick(this.shakes);
    while (this.shakes >= SHAKES && this.left > 0) {
      this.shakes -= SHAKES;
      this.crabs[--this.left].userData.fly = 1;
      game.audio.tone(420, 0, 0.16, 0.25, 'triangle', 1.8);
      game.stunts.trick('Crab in the box', 80, 0.08);
    }
    if (this.left > 0) return;
    this.stop();
    game.rewards.add(40, 'crab wrangler');
    game.ui.hud.toast('All crabs back in the box. They are plotting', 'good');
  }

  stop() {
    this.on = false;
    this.pull = 0;
    this.wait = 22;
    this.game.ui.hud.chip(null);
  }

  update(dt, road) {
    const { game } = this;
    const { van, input } = game;
    for (const m of this.crabs) {
      if (!m.userData.fly) continue;
      m.userData.fly -= dt * 1.6;
      m.position.y += dt * 3 * m.userData.fly;
      m.position.z -= dt * 3.4;
      m.rotation.x -= dt * 12;
      if (m.userData.fly <= 0) Object.assign(m, { visible: false }), (m.userData.fly = 0), m.rotation.set(0, 0, 0);
    }
    if (!road.carries('crabs')) {
      if (this.on) this.stop();
      return;
    }
    if (!this.on) {
      if (!road.clear || van.speed < 13 || this.escapes >= 2) return;
      this.wait -= dt;
      if (this.wait <= 0) this.escape();
      return;
    }
    this.time += dt;
    // A nip pulls the wheel one way for a moment, never hard enough to throw the van off a straight road.
    this.nip -= dt;
    if (this.nip <= 0) {
      this.nip = 1.5 + Math.random() * 0.5;
      this.way = Math.random() < 0.5 ? -1 : 1;
      game.audio.tone(900, 0, 0.06, 0.16, 'square', 0.6);
    }
    this.pull += ((this.nip > 1.05 ? this.way * 0.45 * (this.left / CRABS) : 0) - this.pull) * ease(9, dt);
    const turn = input.turn;
    if (turn && turn !== this.lastTurn) {
      if (this.lastTurn) this.shake(1);
      this.lastTurn = turn;
    }
    if (van.leapt && !van.grounded && !this.jumped) this.shake(2);
    this.jumped = !van.grounded;
    if (!this.on) return;
    this.crabs.forEach((m, i) => {
      if (i >= this.left) return;
      m.position.x = clamp(SEATS[i][0] + Math.sin(game.time * 3 + i * 2) * 0.25, -0.75, 0.75);
      m.rotation.set(0, Math.sin(game.time * 4 + i) * 0.5, Math.sin(game.time * 14 + i) * 0.12);
    });
    game.ui.hud.chip(`Crabs loose: ${this.left}`, 'Wiggle A and D!');
    if (this.time < 22) return;
    this.tidy = false;
    this.stop();
    for (const m of this.crabs) m.visible = false;
    game.ui.hud.toast('The crabs got bored and went back in by themselves');
  }
}
