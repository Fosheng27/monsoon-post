// Parcels with a character of their own: cakes that cool, a blade that catches the wind, a trumpet that will not keep quiet.
import * as THREE from '../../../vendor/three.module.min.js';
import { clamp } from '../../core/mathTools.js';
import { materials } from '../../core/materials.js';
import { MeshBuilder } from '../../core/meshBuilder.js';
import { createGlow } from '../trials/trialProps.js';

const HOT = 60;

export class HotCakes {
  constructor(game) {
    this.game = game;
    this.steam = Array.from({ length: 7 }, () => {
      const s = createGlow('#fff3e0', 1);
      s.material.blending = THREE.NormalBlending;
      s.visible = false;
      game.van.body.add(s);
      return s;
    });
  }

  reset() {
    this.heat = 100;
    this.shown = false;
    for (const s of this.steam) s.visible = false;
  }

  arrived() {
    return this.heat >= HOT ? { coins: 25, text: 'Still steaming' } : { coins: 0, text: 'A little cold, but eaten' };
  }

  update(dt, road) {
    const { game } = this;
    const on = road.carries('ricecakes') && game.mode === 'van';
    if (!road.carries('ricecakes')) this.heat = 100;
    this.steam.forEach((s, i) => {
      s.visible = on && this.heat > 25;
      const t = (game.time * 0.7 + i / this.steam.length) % 1;
      s.position.set(Math.sin(i * 4 + game.time) * 0.3, 2.3 + t * 1.5, -0.4 - t * (0.5 + Math.abs(game.van.speed) * 0.08));
      s.scale.setScalar(0.5 + t * 1.3);
      s.material.opacity = (1 - t) * 0.4 * clamp(this.heat / 80);
    });
    if (!on || game.moments.active || game.ui.dialog.isOpen || game.gang.active || game.storm.active || !game.journey.lesson.over) {
      if (this.shown) game.ui.hud.chip(null);
      this.shown = false;
      return;
    }
    const pace = Math.abs(game.van.speed) * 3.6;
    const near = game.navigation.task?.id === 'deliver:ricecakes' && (game.navigation.distance ?? 999) < 70;
    const change = near ? 0 : pace > 88 ? 4 : pace > 55 ? -0.35 : -2.3;
    this.heat = clamp(this.heat + change * dt, 0, 100);
    game.ui.hud.chip(`Rice cakes ${Math.round(this.heat)}\u00b0`, this.heat < HOT ? 'Cold! Boost to warm them' : change > 0 ? 'Sizzling!' : change < -1 ? 'Cooling! Go faster' : 'Hot');
    this.shown = true;
  }
}

export class FanBlade {
  constructor(game) {
    this.game = game;
    const b = new MeshBuilder();
    b.tube(0.16, 0.12, 0.7, '#39424c', { y: 0 });
    for (let i = 0; i < 3; i++) b.at(0, 0.66, 0, (i / 3) * Math.PI * 2, () => b.box(0.42, 0.06, 2.1, i ? '#fff1d2' : '#e4573d', { z: 1.1, rz: 0.2, dark: 0 }));
    b.ball(0.22, '#ffd45e', { y: 0.7 });
    this.blade = b.mesh(materials.solid);
    this.blade.position.set(0, 2.2, -0.5);
    this.blade.visible = false;
    game.van.body.add(this.blade);
  }

  reset() {
    this.told = false;
    this.game.van.lift = 0;
  }

  update(dt, road) {
    const { game } = this;
    const on = road.carries('fanblade');
    this.blade.visible = on;
    game.van.lift = on ? 0.55 : 0;
    if (!on) return void (this.told = false);
    this.blade.rotation.y += dt * (1 + Math.abs(game.van.speed) * (game.van.grounded ? 0.35 : 1.1));
    if (this.told || game.mode !== 'van' || game.van.speed < 6) return;
    this.told = true;
    game.ui.hud.toast('The fan blade catches the wind: every jump flies twice as far!', 'good');
  }
}

export class LooseTrumpet {
  constructor(game) {
    this.game = game;
  }

  reset() {
    this.up = false;
  }

  /** It toots at every jump, a little higher each time. */
  update(dt, road) {
    const { van, audio } = this.game;
    if (!van.grounded && van.leapt && !this.up && road.carries('trumpet')) {
      this.note = ((this.note ?? -1) + 1) % 5;
      const f = [392, 440, 523, 587, 659][this.note];
      audio.tone(f, 0, 0.18, 0.22, 'sawtooth');
      audio.tone(f * 1.5, 0.16, 0.42, 0.24, 'sawtooth', 0.97);
    }
    this.up = !van.grounded;
  }
}
