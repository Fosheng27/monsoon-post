// The two set pieces out in the world, the Dead Letter Spout and the Sluice Run: their gates, their medals, their rewards and playing them again.
import { SluiceRun } from './sluiceRun.js';
import { DeadLetterSpout } from './deadLetterSpout.js';
import { createGateLight } from '../world/waterspout.js';
import { clamp } from '../core/mathTools.js';

const MEDALS = ['No medal', 'Bronze', 'Silver', 'Gold'];
const COINS = [0, 30, 25, 25];
const POINTS = [0, 100, 60, 90];

/** Gates that are open and still without a medal. */
export const gatesUnplayed = ({ sides, journey }) => (sides.open ? sides.list.filter((s) => !journey.sides[s.id]?.medal).map((s) => s.spot) : []);

export class SideInstances {
  constructor(game) {
    this.game = game;
    this.list = [new DeadLetterSpout(game), new SluiceRun(game)];
    for (const side of this.list) {
      side.light = createGateLight(side.color);
      side.light.position.set(side.spot.x, 0, side.spot.z);
      game.scene.add(side.light);
    }
    this.told = new Set();
    this.tried = new Set();
  }

  get spout() {
    return this.list[0];
  }

  reset() {
    this.spout.stop();
    this.told.clear();
    this.tried.clear();
    this.again = null;
  }

  get open() {
    const { journey, playing } = this.game;
    return playing && journey.lesson.over && journey.delivered.length > 0;
  }

  /** The courier is in the air and not to be walked, driven or saved. */
  get flying() {
    return this.spout.flying;
  }

  // ---- finding them ----

  best(side) {
    return this.game.journey.sides[side.id] ?? null;
  }

  tasks() {
    if (!this.open) return [];
    return this.list.map((s) => {
      const best = this.best(s);
      return { id: `side:${s.id}`, kind: 'side', title: s.title, who: s.title, x: s.spot.x, z: s.spot.z, offshore: !!s.byBoat, detail: best ? `${MEDALS[best.medal]}, best ${this.words(s, best.score)}` : s.detail };
    });
  }

  symbols() {
    return this.open ? this.list.map((s) => ({ kind: 'gate', x: s.spot.x, z: s.spot.z, size: 27, color: s.color, medal: this.best(s)?.medal ?? 0, label: s.title })) : [];
  }

  /** One thing at a time: no gate opens during a chase, a race or a flight. */
  get free() {
    const { gang, storm, lampRuns, surprises } = this.game;
    return !this.flying && !gang.active && !storm.active && !lampRuns.run && !surprises.race.run;
  }

  words(side, score) {
    return side.unit === 's' ? `${score.toFixed(1)} s` : `${score} ${side.unit}`;
  }

  options() {
    if (!this.open || !this.free) return [];
    const { body, mode } = this.game;
    const p = body.position;
    return this.list.filter((s) => !!s.byBoat === (mode === 'boat')).map((s) => [Math.hypot(s.spot.x - p.x, s.spot.z - p.z), mode === 'foot' ? 7 : s.reach, s.byBoat ? 'Enter the Dead Letter Spout' : 'Open the sluice gate', () => this.ask(s)]);
  }

  ask(side, last = '') {
    const best = this.best(side);
    const [bronze, silver, gold] = side.marks;
    this.game.ui.dialog.open({
      speaker: side.title, role: best ? `${MEDALS[best.medal]}, best ${this.words(side, best.score)}` : this.tried.has(side.id) ? 'No medal yet' : 'Never tried', text: last ? `${last} ${side.rule}` : side.rule,
      reward: `Gold ${gold}, silver ${silver}, bronze ${bronze} ${side.unit}.${this.game.journey.rewards.includes(side.prize.id) ? '' : ` Any medal wins ${side.prize.text}.`}`,
      choices: [{ label: side.byBoat ? 'Clip on the kite' : 'Turn the wheel', note: side.byBoat ? 'About a minute' : 'Under two minutes', pick: () => this.begin(side) }, { label: 'Another time', pick: () => {} }],
    });
  }

  begin(side) {
    if (!this.free) return;
    this.told.add(side.id);
    this.tried.add(side.id);
    side.begin();
  }

  // ---- what comes of it ----

  medalFor(side, score) {
    return side.marks.filter((m) => (side.unit === 's' ? score <= m : score >= m)).length;
  }

  finish(side, score, line) {
    const { game } = this;
    const { journey } = game;
    const before = this.best(side);
    const medal = this.medalFor(side, score);
    const better = !before || (side.unit === 's' ? score < before.score : score > before.score);
    journey.sides[side.id] = { medal: Math.max(medal, before?.medal ?? 0), score: better ? score : before.score, plays: (before?.plays ?? 0) + 1 };
    let [coins, points] = [0, 0];
    for (let m = (before?.medal ?? 0) + 1; m <= medal; m++) {
      coins += COINS[m];
      points += POINTS[m];
    }
    const notes = [];
    if (coins) notes.push(`+${coins} coins`);
    if (medal && !journey.rewards.includes(side.prize.id)) {
      journey.rewards.push(side.prize.id);
      journey.wear.trail = side.prize.id;
      notes.push(`You win ${side.prize.text}`);
    }
    if (medal && side.byBoat && !journey.owned.includes('kite')) {
      journey.owned.push('kite');
      game.workshop.fit();
      notes.push('The kite is yours to keep: hold Space in the air');
    }
    journey.coins += coins;
    game.rewards.apply();
    if (points) game.rewards.add(points, side.title);
    if (journey.tracked === `side:${side.id}`) journey.tracked = null;
    game.navigation.timer = 0;
    const next = medal < 3 ? ` ${MEDALS[medal + 1]} needs ${side.marks[medal]}.` : '';
    const p = game.body.position;
    game.celebration.confetti(p.x, p.y + 2.4, p.z, 90);
    game.moments.medal({ medal, title: medal ? `${MEDALS[medal]}!` : this.isClose(side, score) ? 'So close!' : 'No medal yet', line: `${line}${next}  ${notes.join('. ')}`, record: better && before ? 'NEW RECORD' : null });
    if (!medal) Object.assign(this, { again: side, last: line });
    game.save();
  }

  isClose(side, score) {
    return side.unit === 's' ? score < side.marks[0] * 1.1 : score >= side.marks[0] * 0.8;
  }

  // ---- while one is on ----

  update(dt) {
    const { game } = this;
    const p = game.body.position;
    // No medal: the next try is one key away.
    if (this.again && !game.moments.active && !game.busy && this.free) {
      const side = this.again;
      this.again = null;
      this.ask(side, this.last);
      this.last = '';
    }
    for (const side of this.list) {
      side.update(dt);
      const away = Math.hypot(side.spot.x - game.camera.position.x, side.spot.z - game.camera.position.z);
      side.light.visible = this.open && !this.flying && !game.storm.active;
      side.light.material.uniforms.uPower.value = clamp((away - 40) / 160) * (0.36 + 0.3 * game.day.night);
      const near = Math.hypot(side.spot.x - p.x, side.spot.z - p.z);
      if (this.open && near < 190 && !this.told.has(side.id) && !game.busy && !game.gang.active && !game.storm.active && !this.flying) {
        this.told.add(side.id);
        game.ui.hud.toast(side.byBoat ? 'The Dead Letter Spout! Sail right up to it by boat' : 'The Sluice Gate: stop in the light and press E', 'good');
      }
      // The gate only answers to somebody who has slowed down, and says so.
      if (near < side.reach && !side.rushed && game.navigation.task?.kind !== 'deliver' && this.open && this.free && !!side.byBoat === (game.mode === 'boat') && Math.abs(game.body.speed) >= 6) {
        side.rushed = true;
        game.ui.hud.toast(side.byBoat ? 'Slow down to clip on the kite' : 'Slow down to open the gate', 'warn');
      } else if (near > side.reach * 3) side.rushed = false;
    }
  }
}
