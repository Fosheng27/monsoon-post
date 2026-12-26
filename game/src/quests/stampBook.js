// The stamp book: one stamp for every kind of good day in the isles. Facts come from the journey; tricks are counted here.
import { LIGHTHOUSES, REGIONS } from '../world/regions.js';
import { DISCOVERIES } from './discoveries.js';
import { JOBS, jobById } from './deliveryJobs.js';
import { UPGRADES } from './workshop.js';

const JUMPS = ['Jump', 'Big air', 'Huge air'];
const sum = (tally, names) => names.reduce((a, n) => a + (tally[n] ?? 0), 0);
const served = (j, region) => j.delivered.filter((id) => jobById(id).to === region).length;
const threes = (j) => Object.values(j.stars).filter((s) => s === 3).length;
const golds = (j) => Object.values(j.medals).filter((m) => m === 3).length;

/** id, picture, title, how much is needed, and how much there is. */
export const STAMPS = [
  ['first', 'letter', 'First parcel', 1, (j) => j.delivered.length],
  ['five', 'letter', '5 parcels', 5, (j) => j.delivered.length],
  ['ten', 'letter', '10 parcels', 10, (j) => j.delivered.length],
  ['all', 'letter', 'All the mail', JOBS.length, (j) => j.delivered.length],
  ['three', 'star', 'Three stars', 1, threes],
  ['threes', 'star', '3 stars, 5 times', 5, threes],
  ['gang', 'gull', 'Beat the Gang', 1, (j) => j.gang.won],
  ['gang3', 'gull', 'Beat them 3 times', 3, (j) => j.gang.won],
  ['gang6', 'gull', 'Beat them 6 times', 6, (j) => j.gang.won],
  ['pounce', 'gull', 'Pounce', 1, (j) => sum(j.tally, ['Pounce'])],
  ...REGIONS.map((r) => [`to-${r.id}`, 'house', r.name, 1, (j) => served(j, r.id)]),
  ['jump', 'ramp', '3 jumps', 3, (j) => sum(j.tally, JUMPS)],
  ['jumps', 'ramp', '25 jumps', 25, (j) => sum(j.tally, JUMPS)],
  ['huge', 'ramp', 'Huge air', 1, (j) => sum(j.tally, ['Huge air'])],
  ...LIGHTHOUSES.map((l) => [`lamp-${l.id}`, 'lamp', l.name.replace(/^The | Light$/g, ''), 1, (j) => +j.lit.includes(l.id)]),
  ['drift', 'wheel', '10 drifts', 10, (j) => sum(j.tally, ['Drift', 'Long drift'])],
  ['combo', 'flame', '1,500 combo', 1500, (j) => j.bestCombo],
  ['combo2', 'flame', '5,000 combo', 5000, (j) => j.bestCombo],
  ['fast', 'flame', '130 km/h', 130, (j) => Math.floor(j.tally.top ?? 0)],
  ['shave', 'wheel', '10 close shaves', 10, (j) => sum(j.tally, ['Close shave', 'Near miss'])],
  ['rows', 'letter', '10 letter rows', 10, (j) => sum(j.tally, ['Full row'])],
  ['cuts', 'wheel', 'All 3 shortcuts', 3, (j) => j.cuts.length],
  ['run', 'gate', 'Win a Lamp Run', 1, (j) => Object.keys(j.medals).length],
  ['runs', 'gate', '3 gold medals', 3, golds],
  ['spout', 'letter', 'The Spout', 1, (j) => j.sides.spout?.medal ?? 0],
  ['sluice', 'wave', 'Sluice Run', 1, (j) => j.sides.sluice?.medal ?? 0],
  ['find', 'shell', '5 discoveries', 5, (j) => j.found.length],
  ['finds', 'shell', 'Every discovery', DISCOVERIES.length, (j) => j.found.length],
  ['float', 'shell', '5 glass floats', 5, (j) => j.floats.length],
  ['wave', 'wave', 'Outran a wave', 1, (j) => sum(j.tally, ['wave'])],
  ['storm', 'wave', 'Beat the monsoon', 1, (j) => +!!j.finished],
].map(([id, art, title, need, have]) => ({ id, art, title, need, have }));

/** Short things to do on the way: [words, count, what is counted]. {n} becomes the number. */
const ERRANDS = [
  ['Jump 2 ramps', 2, (j) => sum(j.tally, JUMPS)],
  ['Drift 3 times', 3, (j) => sum(j.tally, ['Drift', 'Long drift'])],
  ['Catch 2 full rows of letters', 2, (j) => sum(j.tally, ['Full row'])],
  ['Squeeze past 3 posts or trucks', 3, (j) => sum(j.tally, ['Close shave', 'Near miss'])],
  ['Bank 2 combos over 300', 2, (j) => j.tally.combo300 ?? 0],
  ['Get Big air off a ramp', 1, (j) => sum(j.tally, ['Big air', 'Huge air'])],
  ['Drive 1.5 km', 1500, (j) => Math.floor(j.metres)],
  ['Hold a long drift', 1, (j) => sum(j.tally, ['Long drift'])],
];
const ERRAND_PAY = 40;
const STAMP_PAY = 25;

export class StampBook {
  constructor(game) {
    this.game = game;
    this.reset();
  }

  /** What an older season already did is stamped without a fuss. */
  reset() {
    const { journey } = this.game;
    this.errand = null;
    this.rest = 1;
    this.timer = 0;
    if (journey.delivered.length && !journey.stamps.length) journey.stamps = STAMPS.filter((s) => s.have(journey) >= s.need).map((s) => s.id);
    this.fresh = new Set();
  }

  count(name, n = 1) {
    const { tally } = this.game.journey;
    tally[name] = (tally[name] ?? 0) + n;
  }

  topSpeed(kmh) {
    const { tally } = this.game.journey;
    if (kmh > (tally.top ?? 0)) tally.top = kmh;
  }

  /** The stamp that is closest to being finished. */
  nearest() {
    const { journey } = this.game;
    return STAMPS.filter((s) => !journey.stamps.includes(s.id)).map((s) => ({ ...s, share: s.have(journey) / s.need })).sort((a, b) => b.share - a.share)[0] ?? null;
  }

  /** What the foot of the task card shows once the lessons are over. */
  get line() {
    if (!this.errand) return null;
    const { words, need, from, have, done } = this.errand;
    const got = done ? need : Math.min(need, have(this.game.journey) - from);
    return { words, got, need, done };
  }

  update(dt) {
    const { game } = this;
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 0.3;
    this.checkStamps();
    if (!game.firstRound.active) this.checkErrand();
  }

  checkStamps() {
    const { game } = this;
    const { journey } = game;
    if (game.moments.active || game.storm.active) return;
    const s = STAMPS.find((k) => !journey.stamps.includes(k.id) && k.have(journey) >= k.need);
    if (!s) return;
    journey.stamps.push(s.id);
    this.fresh.add(s.id);
    game.ui.hud.toast(`New stamp: ${s.title}  (${journey.stamps.length} of ${STAMPS.length})`, 'good');
    game.audio.stamp();
    game.rewards.add(STAMP_PAY);
  }

  checkErrand() {
    const { game, errand } = this;
    const { journey } = game;
    if (!errand || errand.done || errand.shop < game.time) {
      this.rest -= 0.3;
      if (this.rest > 0) return;
      // Coins are for spending: say so whenever there is something worth having.
      const wish = UPGRADES.find((u) => ['engine', 'tyres', 'rack'].includes(u.id) && !journey.owned.includes(u.id) && journey.coins >= u.cost);
      if (wish && !errand?.shop) {
        this.errand = { words: `Buy a ${wish.name.toLowerCase()} at a workshop`, need: 1, have: (j) => j.owned.length, from: journey.owned.length, done: false, shop: game.time + 120 };
        return;
      }
      const pool = ERRANDS.filter(([words]) => words !== errand?.words);
      const [words, need, have] = pool[Math.floor(Math.random() * pool.length)];
      this.errand = { words, need, have, from: have(journey), done: false };
      return;
    }
    if (errand.have(journey) - errand.from < errand.need) return;
    errand.done = true;
    this.rest = 3;
    journey.coins += 3;
    game.audio.chime('lesson');
    game.ui.hud.tickLesson();
    game.rewards.add(ERRAND_PAY, 'goal done');
  }
}
