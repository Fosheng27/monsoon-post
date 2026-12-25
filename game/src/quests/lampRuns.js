// Lamp Runs: every relit lighthouse opens a dash through lantern gates near it. Beat the clock for bronze, silver or gold.
import { createCallMark, createGate } from '../actors/roadsideCast.js';
import { lighthouseById } from '../world/regions.js';

const GATES = 7;
/** Metres a second that earn bronze, silver and gold. */
const PACE = [17, 23.5, 30];
const MEDALS = ['', 'Bronze', 'Silver', 'Gold'];
const POINTS = [0, 60, 60, 80];
/** light: [road, first sample, last sample, name]. */
const COURSES = {
  tallow: ['Coast Road', 205, 95, 'The Tallow Mile'],
  cloudhook: ['Kite Descent', 14, 108, 'The Cloudhook Drop'],
  reedwick: ['Heron Road', 4, 88, 'The Reedwick Rush'],
  brasshand: ['Heron Bridge', 106, 12, 'The Brasshand Dash'],
  gulltooth: ['Coast Road', 14, 118, 'The Gull Tooth Sprint'],
  farewell: ['Cloud Climb', 10, 128, 'The Farewell Climb'],
  stormwatch: ['Valley Trail', 12, 120, 'The Stormwatch Scramble'],
};

export class LampRuns {
  constructor(game) {
    this.game = game;
    this.courses = Object.entries(COURSES).map(([id, [roadId, from, to, name]]) => {
      const road = game.roads.roads.find((r) => r.id === roadId);
      const way = Math.sign(to - from);
      const start = road.points[from];
      const yaw = Math.atan2(start.dx * way, start.dz * way);
      const points = Array.from({ length: GATES }, (_, i) => road.points[Math.round(from + ((to - from) * (i + 1)) / GATES)]);
      const stretch = road.points.slice(Math.min(from, to), Math.max(from, to) + 1);
      return { id, name, start, yaw, points, way: way > 0 ? stretch : stretch.reverse(), length: Math.abs(to - from) * 4, spot: { x: start.x, z: start.z } };
    });
    this.gates = Array.from({ length: GATES + 1 }, () => {
      const gate = createGate(5.4);
      game.scene.add(gate);
      return gate;
    });
    this.mark = createCallMark();
    game.scene.add(this.mark);
    this.run = null;
    this.times = (c) => PACE.map((v) => Math.round(c.length / v + 1.5));
  }

  reset() {
    this.run = null;
    for (const g of this.gates) g.visible = false;
  }

  get open() {
    const { journey } = this.game;
    return journey.lesson.over ? this.courses.filter((c) => journey.lit.includes(c.id)) : [];
  }

  /** For the chart and the task list. */
  tasks() {
    const { medals, runTimes } = this.game.journey;
    return this.open.map((c) => ({
      id: `run:${c.id}`, kind: 'run', title: c.name, who: c.name, x: c.spot.x, z: c.spot.z,
      detail: runTimes[c.id] ? `${MEDALS[medals[c.id] ?? 0] || 'No medal'}, best ${runTimes[c.id].toFixed(1)} s` : `Lamp Run, gold ${this.times(c)[2]} s`,
    }));
  }

  options() {
    if (this.run) return [];
    const { body, mode } = this.game;
    return this.open.map((c) => [Math.hypot(c.spot.x - body.position.x, c.spot.z - body.position.z), mode === 'van' ? 18 : 6, `Lamp Run: ${c.name}`, () => this.ask(c)]);
  }

  ask(c) {
    const { ui, journey } = this.game;
    const [bronze, silver, gold] = this.times(c);
    const best = journey.runTimes[c.id];
    ui.dialog.open({
      speaker: c.name, role: `Lamp Run by ${lighthouseById(c.id).name}`,
      text: `Seven lantern gates. Gold ${gold} s, silver ${silver} s, bronze ${bronze} s.${best ? ` Your best is ${best.toFixed(1)} s.` : ''} Every gate feeds the boost.`,
      choices: [{ label: 'Light the first gate', note: 'You begin in the van, on the line', pick: () => this.begin(c) }, { label: 'Another time', pick: () => {} }],
    });
  }

  begin(c) {
    const { game } = this;
    game.van.place(c.start.x, c.start.z, c.yaw);
    if (game.mode !== 'van') game.travel.enter('van');
    game.traffic.clearRoad(c.points[3], c.length + 160);
    game.chase.snapTo(game.van.position, c.yaw);
    game.stunts.fill(0.5);
    this.run = { course: c, next: 0, time: 0, count: 3 };
    this.gates.forEach((g, i) => {
      const p = c.points[i];
      g.visible = !!p;
      if (!p) return;
      g.position.set(p.x, p.y, p.z);
      g.rotation.y = Math.atan2(p.dx, p.dz);
    });
  }

  /** While the clock runs, the blue line goes from gate to gate. */
  chaseTask() {
    const { course: c, next } = this.run;
    const p = this.game.van.position;
    const gate = c.points[next];
    const ahead = c.way.slice(c.way.indexOf(gate) - Math.floor(c.length / 4 / GATES), c.way.indexOf(c.points[Math.min(GATES - 1, next + 1)]) + 1);
    const near = ahead.reduce((a, q, i) => (Math.hypot(q.x - p.x, q.z - p.z) < Math.hypot(ahead[a].x - p.x, ahead[a].z - p.z) ? i : a), 0);
    return {
      task: { id: 'lamprun', kind: 'chase', title: c.name, detail: `Gate ${next + 1} of ${GATES}`, x: gate.x, z: gate.z },
      goal: { kind: 'gate', name: `Gate ${next + 1}`, x: gate.x, z: gate.z, top: gate.y + 6.3 },
      route: [{ x: p.x, z: p.z }, ...ahead.slice(near + 1)],
    };
  }

  end(time) {
    const { game } = this;
    const { journey, ui } = game;
    const { course: c } = this.run;
    this.reset();
    ui.hud.chip(null);
    if (!time) return ui.hud.toast(`Out of time. The start of ${c.name} is waiting for you`, 'warn');
    const medal = this.times(c).filter((t) => time <= t).length;
    const before = journey.medals[c.id] ?? 0;
    const record = !journey.runTimes[c.id] || time < journey.runTimes[c.id];
    if (record) journey.runTimes[c.id] = time;
    if (medal > before) {
      journey.medals[c.id] = medal;
      let points = 0;
      for (let m = before + 1; m <= medal; m++) points += POINTS[m];
      journey.coins += 10 * (medal - before);
      game.rewards.add(points, `${MEDALS[medal]} medal`);
    }
    const p = game.van.position;
    game.celebration.confetti(p.x, p.y + 2.6, p.z, 90, game.van.velocity);
    const wish = medal < 3 ? ` ${MEDALS[medal + 1]} needs ${this.times(c)[medal]} s.` : '';
    if (journey.tracked === `run:${c.id}` || medal) journey.tracked = null;
    game.navigation.timer = 0;
    game.moments.medal({ medal, title: `${MEDALS[medal]}!`, line: `${c.name}: ${time.toFixed(1)} s.${wish}${medal > before ? `  +${10 * (medal - before)} coins` : ''}`, record: record && before ? 'NEW RECORD' : null });
    game.save();
  }

  update(dt) {
    const { game, run, mark } = this;
    const p = game.body.position;
    const near = run || game.storm.active ? null : this.open.find((c) => Math.hypot(c.spot.x - p.x, c.spot.z - p.z) < 220);
    mark.visible = !!near;
    if (near) {
      mark.position.set(near.start.x, near.start.y + 4.4 + Math.sin(game.time * 3) * 0.2, near.start.z);
      const arch = this.gates[GATES];
      arch.visible = true;
      arch.position.set(near.start.x, near.start.y, near.start.z);
      arch.rotation.y = near.yaw;
      if (Math.hypot(near.spot.x - p.x, near.spot.z - p.z) < 60 && this.told !== near.id && game.mode === 'van' && !game.storm.active) {
        this.told = near.id;
        game.ui.hud.toast(`${near.name}: stop under the arch and press E to race`, 'good');
      }
    } else this.gates[GATES].visible = false;
    if (!run) return;
    if (game.mode !== 'van') return this.end(0);
    const { course: c } = run;
    if (run.count > 0) {
      const before = Math.ceil(run.count);
      run.count -= dt;
      game.van.velocity.set(0, 0, 0);
      if (Math.ceil(run.count) !== before) game.audio.chime(run.count > 0 ? 'tick' : 'horn');
      return game.ui.hud.chip(c.name.replace('The ', ''), run.count > 0 ? `Ready ... ${Math.ceil(run.count)}` : 'Go!');
    }
    run.time += dt;
    const [bronze, silver, gold] = this.times(c);
    for (let i = 0; i < GATES; i++) {
      this.gates[i].visible = i >= run.next;
      this.gates[i].userData.ring.visible = i === run.next;
    }
    const goal = c.points[run.next];
    if (Math.hypot(goal.x - p.x, goal.z - p.z) < 7.5) {
      run.next++;
      game.stunts.fill(0.12);
      game.audio.trick(run.next);
      if (run.next === GATES) return this.end(run.time);
    }
    const [aim, limit] = run.time < gold ? ['gold', gold] : run.time < silver ? ['silver', silver] : ['bronze', bronze];
    if (run.time > bronze) return this.end(0);
    game.ui.hud.chip(`Gate ${run.next + 1} of ${GATES}`, `${run.time.toFixed(1)} s   ${aim} ${limit} s`);
  }
}
