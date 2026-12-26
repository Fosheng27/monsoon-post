// Which way with this parcel? Finds two or three real roads to the same doorstep, says what each is like, and pays for the one driven.
import { gatesUnplayed } from '../instances/sideInstances.js';
import { STORM_METRES, STORM_PAY } from './stormDriving.js';
import { DAY_SECONDS } from '../world/dayNight.js';
import { DISCOVERIES } from './discoveries.js';
import { bagSize } from './journey.js';
import { ISLANDERS } from './deliveryJobs.js';
import { regionById } from '../world/regions.js';
import { smoothstep } from '../core/mathTools.js';

export const ROUTE_COLORS = ['#1583ff', '#d63bb4', '#ff8a1f'];
const COLOR_NAMES = ['blue', 'pink', 'orange'];
const STEP = 4;
/** What a road pays on top, for the trouble of taking it. */
const EXTRA = { rough: 22, gulls: 20, sights: 8 };
/** A detour may be this much longer in time than the quickest way, and needs this many metres that none of the others has. */
const LONGEST = 1.9;
const OWN = 260;
/** Metres of longer road worth one coin, as in every delivery. */
const PER_COIN = 30;
/** Seconds and coins that nobody would choose a road for. */
const SAME_TIME = 5;
const SAME_PAY = 12;
/** Metres off the chosen road before it stops counting. */
const NEAR = 26;
const DRIVEN = 0.8;

export class RouteChoice {
  constructor(game) {
    this.game = game;
    /** Every road sample knows its road, so a way can be saved as a few numbers. */
    this.home = new Map();
    for (const road of game.roads.roads) road.points.forEach((p, i) => this.home.set(p, [road, i]));
    this.reset();
  }

  reset() {
    this.ways = new Map();
    this.offered = null;
    this.warned = false;
  }

  get journey() {
    return this.game.journey;
  }

  // ---- finding the ways ----

  /** The plain way there, and every way that leads over a shortcut or through the middle of another road. */
  candidates(from, to) {
    const { roads } = this.game;
    const list = [roads.findRoute(from, to)];
    const via = (road, a, b) => {
      const [enter, leave] = [road.points[a], road.points[b]];
      list.push([...roads.findRoute(from, enter, false, false), ...roads.slicePoints(road, a, b), ...roads.findRoute(leave, to, false, false)]);
    };
    for (const road of roads.roads) {
      if (road.foot) continue;
      const last = road.points.length - 1;
      via(road, 0, last);
      via(road, last, 0);
    }
    return list.map((way) => way.filter((p, i) => p !== way[i - 1] && this.home.has(p))).filter((way) => this.flows(way));
  }

  /** No way that turns round on itself. */
  flows(way) {
    if (new Set(way).size < way.length) return false;
    for (let i = 3; i < way.length - 3; i++) {
      const [a, b, c] = [way[i - 3], way[i], way[i + 3]];
      if ((b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z) < -95) return false;
    }
    return true;
  }

  roadsOf(way) {
    const metres = new Map();
    for (const p of way) {
      const [road] = this.home.get(p);
      metres.set(road, (metres.get(road) ?? 0) + STEP);
    }
    return metres;
  }

  /** What a way is like at the hour the van will be on it. */
  describe(way) {
    const { game } = this;
    const { front, journey } = game;
    const closeness = game.closeness;
    let [time, storm, rough] = [6, 0, 0];
    for (const p of way) {
      const [road] = this.home.get(p);
      const hour = (journey.hour + (time / DAY_SECONDS) * 24) % 24;
      // The front eases after the clock, so it is a little behind where it wants to be.
      const goal = front.goalAt(hour, closeness);
      const x = front.x + (goal - front.x) * smoothstep(0, 12, time);
      const wet = front.called && front.depthAt(p.x, p.z, x) > 15;
      if (wet) storm += STEP;
      if (road.dirt) rough += STEP;
      time += STEP / (road.dirt ? 13.5 : wet ? 16 : 18);
    }
    // Something new to see on the way: an undiscovered place, or a gate nobody has been through.
    const sights = [...DISCOVERIES.filter((d) => !journey.found.includes(d.id)), ...gatesUnplayed(this.game)].filter((d) => way.some((p) => Math.hypot(p.x - d.x, p.z - d.z) < 55));
    return { way, metres: way.length * STEP, time, storm, rough, sights };
  }

  /** Two or three ways that differ, the quickest first; nothing when only one makes sense. */
  options(job) {
    const { spots } = this.game.world;
    const all = this.candidates(spots[job.from], spots[job.to]).map((way) => this.describe(way)).sort((a, b) => a.time - b.time);
    const picked = [];
    for (const o of all) {
      if (picked.length === 3 || o.time > all[0].time * LONGEST) break;
      if (picked.every((k) => this.ownMetres(o, k) >= OWN && this.ownMetres(k, o) >= OWN)) picked.push(o);
    }
    if (picked.length < 2) return [];
    // The gulls watch the quickest dry, sealed road; whoever takes another is left alone.
    const gulls = this.game.gang.interested ? picked.filter((o) => o.metres - o.rough - o.storm > 420 && o.storm < 200).sort((a, b) => a.time - b.time)[0] : null;
    const base = job.pay + this.game.post.farPay(job.from, job.to) + (this.journey.finished ? 15 : 0);
    const options = picked.map((o, i) => {
      const risks = [];
      const stormy = o.storm > STORM_METRES + 130;
      if (stormy) risks.push('storm');
      if (o === gulls) risks.push('gulls');
      if (o.rough > 90) risks.push('rough');
      if (o.sights.length) risks.push('sights');
      const shown = risks.slice(0, 2);
      // Trouble is paid for, though less when it is the quickest way as well; and the longer the road, the more it pays.
      const longer = Math.max(0, Math.round((o.metres - picked[0].metres) / PER_COIN));
      const extra = longer + shown.reduce((sum, r) => sum + (r === 'rough' && !i ? 12 : EXTRA[r] ?? 0), 0);
      return { ...o, name: this.nameOf(o, picked), color: ROUTE_COLORS[i], risks: shown, gulls: o === gulls, extra, pay: Math.round(base * (stormy ? STORM_PAY : 1)) + extra };
    });
    // Nobody takes a slower road that pays no more and is no safer, and two roads that come to much the same are one too many.
    const worth = [];
    for (const o of options) {
      const noWorse = (a, b) => a.risks.every((r) => r === 'sights' || b.risks.includes(r));
      if (options.some((k) => k !== o && noWorse(k, o) && k.pay >= o.pay && k.time < o.time + (k.pay > o.pay ? SAME_TIME : 0) && !(noWorse(o, k) && k.time > o.time && k.pay - o.pay <= SAME_PAY))) continue;
      if (worth.some((k) => noWorse(k, o) && noWorse(o, k) && Math.abs(o.time - k.time) <= SAME_TIME && Math.abs(o.pay - k.pay) <= SAME_PAY)) continue;
      worth.push(o);
    }
    return worth.length < 2 ? [] : worth.map((o, i) => ({ ...o, color: ROUTE_COLORS[i] }));
  }

  /** How much of one way the other does not share. */
  ownMetres(o, other) {
    const set = new Set(other.way);
    return o.way.reduce((sum, p) => sum + (set.has(p) ? 0 : STEP), 0);
  }

  /** Called after the road that is most its own. */
  nameOf(option, picked) {
    const others = picked.filter((o) => o !== option).map((o) => this.roadsOf(o.way));
    const own = [...this.roadsOf(option.way)].map(([road, m]) => [road, m - Math.max(...others.map((o) => o.get(road) ?? 0))]);
    // A shortcut is the reason to go that way, however short it is.
    return own.sort((a, b) => b[1] * (b[0].cut ? 4 : 1) - a[1] * (a[0].cut ? 4 : 1))[0][0].id;
  }

  // ---- choosing ----

  /** Straight after a pickup at the counter; never on the first round. */
  offer(job) {
    const { game, journey } = this;
    if (game.firstRound.active || !journey.lesson.over || game.mode === 'van' && game.van.speed > 2) return;
    const options = this.options(job);
    if (options.length < 2) return;
    this.offered = { id: job.id, options };
    game.ui.routes.open({ job, who: ISLANDERS[job.to].name, place: regionById(job.to).name, options, pick: (o) => this.choose(job, o) });
  }

  choose(job, option) {
    const { game, journey } = this;
    journey.routes[job.id] = { name: option.name, color: option.color, legs: this.pack(option.way), extra: option.extra, gulls: option.gulls, rough: option.risks.includes('rough'), at: 0, driven: 0 };
    const parcel = journey.bag.find((b) => b.id === job.id);
    if (parcel) game.stars.fitTo(parcel, option.metres, option.time);
    journey.tracked = `deliver:${job.id}`;
    this.warned = false;
    game.navigation.timer = 0;
    game.ui.hud.toast(`${option.name}: follow the ${COLOR_NAMES[ROUTE_COLORS.indexOf(option.color)]} line`, 'good');
    game.save();
  }

  /** A way as [road, first sample, last sample], short enough for a save. */
  pack(way) {
    const legs = [];
    for (const p of way) {
      const [road, i] = this.home.get(p);
      const leg = legs.at(-1);
      if (leg?.[0] === road.id && Math.abs(i - leg[2]) === 1) leg[2] = i;
      else legs.push([road.id, i, i]);
    }
    return legs;
  }

  wayOf(id) {
    const chosen = this.journey.routes[id];
    if (!chosen) return null;
    if (this.ways.get(id)?.chosen !== chosen) {
      const { roads } = this.game;
      const way = chosen.legs.flatMap(([road, a, b]) => {
        const r = roads.roads.find((k) => k.id === road);
        return r ? roads.slicePoints(r, a, b) : [];
      });
      this.ways.set(id, { chosen, way });
    }
    return this.ways.get(id).way;
  }

  // ---- driving it ----

  /** The ways that were offered for this parcel and not taken. */
  get others() {
    const { current, offered } = this;
    return current && offered?.id === current.id ? offered.options.filter((o) => o.color !== current.chosen.color) : [];
  }

  /** The chosen way for the parcel being delivered now, or null. */
  get current() {
    const { task, goal } = this.game.navigation;
    if (task?.kind !== 'deliver' || goal?.water) return null;
    const id = task.id.slice(8);
    const chosen = this.journey.routes[id];
    return chosen ? { id, chosen, way: this.wayOf(id) } : null;
  }

  /** What the line on the road looks like just now, in a word. */
  get colorName() {
    return COLOR_NAMES[ROUTE_COLORS.indexOf(this.color)] ?? 'blue';
  }

  get color() {
    return this.onIt ? this.current?.chosen.color ?? null : null;
  }

  /** Where along the way somebody stands, looking a little back and well ahead of where they were. */
  place(way, at, p) {
    let best = { index: at, distance: Infinity };
    for (let i = Math.max(0, at - 12); i < way.length; i++) {
      const d = Math.hypot(way[i].x - p.x, way[i].z - p.z);
      if (d < best.distance - (i > at + 60 ? 8 : 0)) best = { index: i, distance: d };
    }
    return best;
  }

  /** The rest of the chosen way, for the blue line; null when the courier has left it. */
  ahead(task, from) {
    this.onIt = false;
    const { current } = this;
    if (!current || current.id !== task.id.slice(8)) return null;
    const { index, distance } = this.place(current.way, current.chosen.at, from);
    if (distance > (this.game.mode === 'foot' ? 60 : 45)) return null;
    this.onIt = true;
    return current.way.slice(Math.min(index + 1, current.way.length - 1));
  }

  update() {
    const { game } = this;
    const { current } = this;
    if (!current || game.mode !== 'van') return;
    const { chosen, way } = current;
    const { index, distance } = this.place(way, chosen.at, game.van.position);
    if (distance < NEAR) {
      // Every sample driven counts, at whatever speed; a jump ahead does not.
      if (index > chosen.at) chosen.driven += Math.min(index - chosen.at, 14);
      chosen.at = Math.max(chosen.at, index);
      this.warned = false;
    } else if (distance > 60 && !this.warned && chosen.driven > 5 && !game.gang.active && chosen.extra) {
      this.warned = true;
      game.ui.hud.toast(`Off the ${chosen.name}: its extra pay needs the whole road`, 'warn');
    }
  }

  /** Coins for the road, and what to say about it. */
  settle(id) {
    const chosen = this.journey.routes[id];
    const way = this.wayOf(id);
    delete this.journey.routes[id];
    if (!chosen?.extra || chosen.driven < way.length * DRIVEN) return { coins: 0, text: null };
    return { coins: chosen.extra, text: `By ${chosen.name} +${chosen.extra}` };
  }

  /** May gulls lie in wait for this parcel? Only on the road that was marked for it. true, false, or null for no choice made. */
  gullsOn(id) {
    return this.journey.routes[id]?.gulls ?? null;
  }
}
