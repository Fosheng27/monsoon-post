// The Mail Dash: six gates along the coast road against Juno Quill's stopwatch.
import { createCallMark, createGate } from '../actors/roadsideCast.js';
import { besideRoad } from '../places/houseKit.js';

const LOOK = { skin: '#8d5a3a', coat: '#23446b', trim: '#ffd45e', legs: '#34404c', boots: '#26262b', hair: '#1f1a18', style: 'curly', outfit: 'jacket', hat: 'cap', hatColor: '#ffd45e', scarf: '#fff6e4' };
const START = 10;
const GAP = 14;
const GATES = 6;
const LIMIT = 22;

export class MailDash {
  constructor(game, surprises) {
    this.game = game;
    this.surprises = surprises;
    const at = besideRoad(game.roads, -455, 336, -7.4);
    this.spot = { x: at.x, z: at.z };
    this.host = game.islanders.add(LOOK, at.x, at.z, at.turn, 0);
    const coast = game.roads.roads.find((r) => r.id === 'Coast Road');
    const from = coast.points.reduce((best, p, i) => (Math.hypot(p.x - at.x, p.z - at.z) < Math.hypot(coast.points[best].x - at.x, coast.points[best].z - at.z) ? i : best), 0);
    // The road was surveyed from the beach to the town, so the dash runs down its indices.
    this.points = Array.from({ length: GATES }, (_, i) => coast.points[Math.max(2, from - START - i * GAP)]);
    this.startLine = coast.points[from];
    this.gates = this.points.map((p) => {
      const gate = createGate(5.1);
      gate.position.set(p.x, p.y, p.z);
      gate.rotation.y = Math.atan2(p.dx, p.dz);
      game.scene.add(gate);
      return gate;
    });
    this.mark = createCallMark();
    game.scene.add(this.mark);
    this.run = null;
  }

  reset() {
    this.run = null;
    this.told = false;
    this.game.ui?.hud.chip(null);
  }

  options() {
    if (this.run) return [];
    const p = this.game.body.position;
    return [[Math.hypot(this.spot.x - p.x, this.spot.z - p.z), this.game.mode === 'van' ? 12 : 4, 'Talk to Juno Quill', () => this.ask()]];
  }

  ask() {
    const { ui, journey } = this.game;
    const best = journey.bestDash ? ` Your best is ${journey.bestDash.toFixed(1)} seconds.` : '';
    ui.dialog.open({
      speaker: 'Juno Quill', role: 'Keeper of the stopwatch', text: `Six gates down the coast road. Beat ${LIMIT} seconds and there are 25 coins and some bragging in it.${best}`,
      choices: [{ label: 'Start the Mail Dash', note: 'You begin in the van, on the line', pick: () => this.begin() }, { label: 'Another time', pick: () => {} }],
    });
  }

  begin() {
    const { game } = this;
    const p = this.startLine;
    const yaw = Math.atan2(-p.dx, -p.dz);
    game.van.place(p.x - Math.cos(yaw) * 1.9, p.z + Math.sin(yaw) * 1.9, yaw);
    if (game.mode !== 'van') game.travel.enter('van');
    game.traffic.clearRoad(this.points[3], 480);
    game.chase.snapTo(game.van.position, yaw);
    this.run = { next: 0, time: 0, count: 3 };
    this.gates.forEach((g) => (g.visible = true));
  }

  end(won) {
    const { game, run } = this;
    const { journey } = game;
    this.gates.forEach((g) => (g.visible = false));
    game.ui.hud.chip(null);
    this.run = null;
    if (!won) {
      game.ui.hud.toast('Out of time. Juno waves you back for another go', 'warn');
      return;
    }
    const record = !journey.bestDash || run.time < journey.bestDash;
    if (record) journey.bestDash = run.time;
    if (!this.surprises.finish('race', 25, 'Mail Dash Won', `${run.time.toFixed(1)} seconds. Juno checks the watch twice.`)) {
      game.audio.chime('discover');
      game.ui.hud.banner(`${run.time.toFixed(1)} seconds`, record ? 'A new record for the coast road.' : `Your best is ${journey.bestDash.toFixed(1)}.`);
    }
  }

  update(dt) {
    const { game, run } = this;
    const p = game.body.position;
    const near = Math.hypot(this.spot.x - p.x, this.spot.z - p.z);
    this.host.hidden = this.surprises.quiet;
    this.mark.visible = !this.surprises.quiet && !run && near < 170 && !this.surprises.isDone('race');
    if (this.mark.visible) {
      this.mark.position.set(this.spot.x, game.field.sample(this.spot.x, this.spot.z) + 2.6 + Math.sin(game.time * 3) * 0.12, this.spot.z);
      if (near < 45 && !this.told) {
        this.told = true;
        this.host.wave = 4;
        game.ui.hud.toast('A racer by the road wants a word. Stop and press E', 'good');
      }
    }
    if (!run) return;
    if (game.mode !== 'van') return void this.end(false);
    if (run.count > 0) {
      const before = Math.ceil(run.count);
      run.count -= dt;
      game.van.velocity.set(0, 0, 0);
      if (Math.ceil(run.count) !== before) game.audio.chime(run.count > 0 ? 'tick' : 'horn');
      game.ui.hud.chip('Mail Dash', run.count > 0 ? `Ready ... ${Math.ceil(run.count)}` : 'Go!');
      return;
    }
    run.time += dt;
    this.gates.forEach((g, i) => {
      g.visible = i >= run.next;
      g.userData.ring.visible = i === run.next;
    });
    const goal = this.points[run.next];
    if (Math.hypot(goal.x - p.x, goal.z - p.z) < 7) {
      run.next++;
      game.audio.chime('float');
      if (run.next === GATES) return void this.end(true);
    }
    if (run.time > LIMIT) return void this.end(false);
    game.ui.hud.chip('Mail Dash', `Gate ${run.next + 1} of ${GATES}   ${(LIMIT - run.time).toFixed(1)} s`);
  }
}
