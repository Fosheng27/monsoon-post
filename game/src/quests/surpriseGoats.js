// A family of goats has chosen the warm road for a nap. A good horn is all it takes.
import { ease, turnToward } from '../core/mathTools.js';
import { createCallMark, createGoat } from '../actors/roadsideCast.js';

const COATS = [['#f2ece0', '#8a6a50'], ['#9a7a5c', '#f2ece0'], ['#d9c4a2', '#6b5a4e'], ['#5a4e4a', '#e9dcc6'], ['#f7f1e4', '#c98a5e']];

export class GoatJam {
  constructor(game, surprises) {
    this.game = game;
    this.surprises = surprises;
    const { p } = game.roads.nearestAnywhere(-596, 105);
    this.centre = p;
    this.goats = COATS.map(([coat, patch], i) => {
      const mesh = createGoat(coat, patch);
      mesh.scale.setScalar(i === 4 ? 0.62 : 0.95 + (i % 2) * 0.12);
      game.scene.add(mesh);
      const across = (i - 2) * 1.5;
      const along = ((i * 3) % 5) * 1.1 - 2;
      const home = { x: p.x - p.dz * across + p.dx * along, z: p.z + p.dx * across + p.dz * along };
      const side = across < 0 ? -1 : 1;
      const away = { x: p.x - p.dz * side * (9 + i) + p.dx * along * 2.5, z: p.z + p.dx * side * (9 + i) + p.dz * along * 2.5 };
      return { mesh, home, away, at: { ...home }, yaw: i * 1.9, step: i, leaving: false, wait: 0 };
    });
    this.mark = createCallMark();
    game.scene.add(this.mark);
  }

  get active() {
    return !this.surprises.quiet && !this.surprises.isDone('goats');
  }

  reset() {
    for (const g of this.goats) {
      g.leaving = this.surprises.isDone('goats');
      Object.assign(g.at, g.leaving ? g.away : g.home);
    }
    this.told = false;
    this.cleared = false;
  }

  distance() {
    const p = this.game.body.position;
    return Math.hypot(p.x - this.centre.x, p.z - this.centre.z);
  }

  honk() {
    if (!this.active || this.distance() > 45) return;
    this.cleared = true;
    this.goats.forEach((g, i) => {
      if (!g.leaving) Object.assign(g, { leaving: true, wait: i * 0.25 });
    });
    this.game.audio.bleat();
    this.surprises.finish('goats', 14, 'Goat Traffic', 'Five of them, one opinion. The littlest one bows.');
  }

  update(dt) {
    const d = this.distance();
    const seen = d < 170 && !this.surprises.quiet;
    this.mark.visible = seen && this.active;
    if (this.mark.visible) this.mark.position.set(this.centre.x, this.centre.y + 3.3 + Math.sin(this.game.time * 3) * 0.15, this.centre.z);
    if (this.active && d < 48 && !this.told) {
      this.told = true;
      this.game.ui.hud.toast(this.game.mode === 'van' ? 'Goats on the road! Sound the horn: press H' : 'Goats on the road! Bring the van and sound the horn', 'good');
      this.game.audio.bleat();
    }
    const body = this.game.body;
    for (const g of this.goats) {
      g.mesh.visible = seen;
      if (!seen) continue;
      g.wait -= dt;
      // Nobody is ever run over: goats read bumpers very well.
      const near = Math.hypot(body.position.x - g.at.x, body.position.z - g.at.z);
      if (near < 4.6 && this.game.mode === 'van' && Math.abs(body.speed) > 1) g.leaving = true;
      const to = g.leaving && g.wait <= 0 ? g.away : g.at;
      const left = Math.hypot(to.x - g.at.x, to.z - g.at.z);
      let hop = 0;
      if (left > 0.3) {
        const yaw = Math.atan2(to.x - g.at.x, to.z - g.at.z);
        g.yaw = turnToward(g.yaw, yaw, ease(9, dt));
        const pace = near < 5 ? 9 : 5.5;
        g.at.x += Math.sin(yaw) * pace * dt;
        g.at.z += Math.cos(yaw) * pace * dt;
        g.step += dt * 13;
        hop = Math.abs(Math.sin(g.step)) * 0.4;
      }
      g.mesh.position.set(g.at.x, this.game.collision.groundAt(g.at.x, g.at.z, 1e5) + hop, g.at.z);
      g.mesh.rotation.set(left > 0.3 ? Math.cos(g.step) * 0.16 : Math.sin(this.game.time * 0.8 + g.step) * 0.02, g.yaw + (left > 0.3 ? 0 : Math.sin(this.game.time * 0.3 + g.step) * 0.25), 0, 'YXZ');
    }
  }
}
