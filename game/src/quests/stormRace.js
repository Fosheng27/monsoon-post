// Racing the monsoon: a giant wave behind, lightning ahead, and the Gull Gang, of all people, showing the way.
import * as THREE from '../../vendor/three.module.min.js';
import { struck } from './stormDriving.js';
import { GiantWave } from '../world/giantWave.js';
import { LightningStrikes } from '../world/lightningStrikes.js';
import { clamp, ease, turnToward, wrapAngle } from '../core/mathTools.js';

const STEP = 4;
/** Metres between signposts, where a second try begins. */
const POST = 300;
const HEAD_START = 66;
const CAUGHT = 5;
const COAST = ['Coast Road', 'Amber Road', 'Heron Road', 'Heron Bridge'];
const SURGE_LENGTH = 132;
/** How the two races differ: the wave's pace, its height, seconds between bolts and how many tries before it lets you go. */
const KINDS = {
  surge: { title: 'Storm surge!', text: 'A giant wave is coming up the road behind you. Hold Shift!', pace: 18, height: 21, bolts: 0, tries: 3, mercy: 0.6, task: 'Storm surge', detail: 'Stay ahead until it breaks', goal: 'High ground', soaked: 'The wave rolls over you and is gone. The mail is damp but whole. It will be back.' },
  finale: { title: 'The Monsoon', text: 'Carry the last flame to the breakwater. Follow the gulls. Do not look back.', pace: 20.2, height: 27, bolts: 2.6, tries: 99, mercy: 0.75, start: true, task: 'The last flame', detail: 'To the breakwater, ahead of the monsoon', goal: 'Breakwater' },
};
/** A race with water and nothing else: no lightning, no gulls, no weather. */
export const FLOOD = { bolts: 0, tries: 4, mercy: 0.62, dry: true, start: true, flood: true };
const CHEERS = ['This way, postie!', 'Follow us!', 'Left! No, right!', 'Pedal, pedal!', 'Mum said no swimming!', 'We are HELPING!', 'Nearly there!'];

export class StormRace {
  constructor(game) {
    this.game = game;
    this.wave = new GiantWave(game.scene);
    this.lightning = new LightningStrikes(game.scene, game.collision);
    this.phase = 'idle';
    const road = (id) => game.roads.roads.find((r) => r.id === id).points;
    this.finalWay = [...road('Tallow Lane').slice(1, 66).reverse(), ...road('Coast Road').slice().reverse(), ...road('Heron Bridge').slice(1), ...road('Breakwater Road').slice(1, 34)];
    const { x, z } = this.finalWay[0];
    this.spot = { x, z };
    this.mirror = new THREE.PerspectiveCamera(46, 3.4, 0.5, 600);
    this.mirror.layers.set(1);
  }

  get active() {
    return this.phase !== 'idle';
  }

  get finale() {
    return this.active && this.kind === KINDS.finale;
  }

  /** The last light may only be reached by outrunning what it is lit against. */
  get due() {
    const { journey } = this.game;
    return !journey.finished && !journey.lit.includes('stormwatch') && journey.lit.length >= 6;
  }

  reset() {
    if (this.active) this.game.weather.forced = this.sky;
    this.phase = 'idle';
    this.wave.hide();
    this.lightning.clear();
    this.fail = null;
    this.game.traffic.parked = false;
    for (const r of this.game.gang.riders) r.root.visible = false;
    this.game.ui?.hud.chip(null);
    this.game.ui?.hud.storm(null);
  }

  // ---- how they begin ----

  options() {
    if (this.active || !(this.due || this.game.journey.finished)) return [];
    const p = this.game.body.position;
    const { finished, records } = this.game.journey;
    const words = finished ? `Race the monsoon again${records.monsoon ? ` (best ${records.monsoon.toFixed(1)} s)` : ''}` : 'Carry the last flame';
    return [[Math.hypot(this.spot.x - p.x, this.spot.z - p.z), this.game.mode === 'van' ? 16 : 9, words, () => (finished ? this.begin(this.finalWay, KINDS.finale) : this.ask())]];
  }

  ask() {
    this.game.ui.dialog.open({
      speaker: 'Wenna Tull', role: 'Postmaster', text: 'Six lamps burn, and the monsoon has noticed. The Stormwatch needs one last flame. Carry it from here, where you lit your first, right along the coast to the breakwater. The Gulls say they will ride ahead. I think they mean it.',
      choices: [{ label: 'Light the lantern and drive', note: 'About 90 seconds. If the wave gets you, you try again from the last signpost', pick: () => this.begin(this.finalWay, KINDS.finale) }, { label: 'Not yet', pick: () => {} }],
    });
  }

  /** Once, on a coast road in the first hour, the sea gives a taste of what is coming. */
  lookForSurge() {
    const { game } = this;
    const { journey, van, navigation, roads } = game;
    if (journey.delivered.length < 2 || journey.tally.wave || (journey.tally.waveMet ?? 0) >= journey.delivered.length || !journey.lesson.over) return;
    if (game.mode !== 'van' || navigation.task?.kind !== 'deliver' || !van.grounded || van.speed < 12 || game.gang.phase !== 'idle' || game.lampRuns.run || game.surprises.race.run || game.moments.active) return;
    if (!COAST.includes(roads.nearest(van.position.x, van.position.z)?.road.id)) return;
    const way = roads.findRoute(van.position, navigation.goal).slice(0, SURGE_LENGTH);
    if (way.length < 95 || way.some((p, i) => i % 12 === 0 && !COAST.includes(roads.nearestAnywhere(p.x, p.z).road.id))) return;
    const facing = Math.atan2(way[6].x - van.position.x, way[6].z - van.position.z);
    if (Math.abs(wrapAngle(facing - van.yaw)) > 0.6) return;
    journey.tally.waveMet = journey.delivered.length;
    this.begin(way, KINDS.surge);
  }

  begin(way, kind) {
    const { game } = this;
    this.way = way;
    this.kind = kind;
    this.length = (way.length - 1) * STEP;
    this.post = 0;
    this.tries = 0;
    this.clock = 0;
    this.aside = 0;
    this.bolts = 0;
    game.traffic.parked = true;
    this.sky = game.weather.forced;
    if (!kind.dry) {
      game.weather.forced = 'storm';
      Object.assign(game.weather.now, { gloom: 0.7, cloud: 1 });
    }
    this.wave.color(kind.flood);
    if (kind.start) {
      const p = way[0];
      game.van.place(p.x, p.z, Math.atan2(way[2].x - p.x, way[2].z - p.z));
      if (game.mode !== 'van') game.travel.enter('van');
      game.stunts.boost = game.stunts.tank;
    }
    game.stunts.fill(0.6);
    this.vanS = this.project(game.van.position, 0, 12);
    this.s = this.vanS - HEAD_START - 16;
    game.gang.riders.forEach((r, i) => {
      Object.assign(r, { s: this.vanS + 16 + i * 5, lane: i - 1, wantLane: i - 1, speed: 20, yaw: game.van.yaw, stagger: 0, signal: 0, spin: 0, wobble: 0, cheer: 1, hop: 0, hopV: 0, away: 0 });
      r.root.visible = !kind.dry;
      r.parcel.visible = false;
    });
    this.phase = 'rise';
    this.time = 0;
    if (!kind.dry) game.audio.thunder(1);
    game.audio.waveRises();
    game.moments.wave(this, kind);
  }

  // ---- the road as a ruler ----

  /** A spot this far along the way and this far to the right of its middle. */
  at(s, lane) {
    const { way } = this;
    const k = s / STEP;
    const i = clamp(Math.floor(k), 0, way.length - 2);
    const [a, b, z, c] = [way[i], way[i + 1], way[Math.max(0, i - 1)], way[Math.min(way.length - 1, i + 2)]];
    const t = k - i;
    // Turn gently from one piece of road to the next, or the long arms of the wave would fold.
    const f = clamp(t);
    let dx = (b.x - z.x) * (1 - f) + (c.x - a.x) * f;
    let dz = (b.z - z.z) * (1 - f) + (c.z - a.z) * f;
    const run = Math.hypot(dx, dz) || 1;
    dx /= run;
    dz /= run;
    const over = t - f;
    const x = a.x + (b.x - a.x) * f + dx * over * STEP - dz * lane;
    const zz = a.z + (b.z - a.z) * f + dz * over * STEP + dx * lane;
    return { x, z: zz, y: a.y + (b.y - a.y) * f, yaw: Math.atan2(dx, dz) };
  }

  project(p, from, to) {
    let best = clamp(Math.floor(from), 0, this.way.length - 2);
    let bestD = Infinity;
    for (let i = Math.max(0, Math.floor(from)); i < Math.min(this.way.length - 1, to); i++) {
      const d = (this.way[i].x - p.x) ** 2 + (this.way[i].z - p.z) ** 2;
      if (d < bestD) [bestD, best] = [d, i];
    }
    const [a, b] = [this.way[best], this.way[best + 1]];
    const run = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return best * STEP + clamp(((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / run, -STEP, STEP);
  }

  /** How far back the camera may sit before the water would close over it. */
  get room() {
    return this.phase === 'run' ? Math.max(3.6, this.gap - 5) : Infinity;
  }

  get gap() {
    return this.vanS - this.s;
  }

  // ---- the race ----

  update(dt) {
    const { game } = this;
    if (!this.active) return this.lookForSurge();
    const { van } = game;
    this.time += dt;
    this.vanS = this.project(van.position, this.vanS / STEP - 14, this.vanS / STEP + 40);
    this[this.phase](dt);
    if (!this.active) return;
    this.followAside(dt);
    this.leadOn(dt);
    this.lightning.update(dt, (x, z) => struck(game, x, z));
    this.draw();
  }

  /** The water comes for the van, on the road or beside it, so the metres on the meter are the metres you see. */
  followAside(dt) {
    const { x, z } = this.game.van.position;
    const p = this.at(this.vanS, 0);
    const lane = (z - p.z) * Math.sin(p.yaw) - (x - p.x) * Math.cos(p.yaw);
    this.aside += (clamp(lane, -45, 45) - this.aside) * ease(1.6, dt);
  }

  rise() {
    if (!this.game.moments.active) this.go();
  }

  go() {
    this.phase = 'run';
    this.time = 0;
    this.waited = 0;
    this.game.chase.snapTo(this.game.van.position, this.game.van.yaw);
    this.game.audio.horn('classic');
  }

  run(dt) {
    const { game, kind } = this;
    const { van, stunts, ui } = game;
    if (game.mode !== 'van') return this.swallow();
    // It has the manners to wait until the driver has found the pedal.
    if (this.time < 5 && van.speed < 4 && !this.tries && (this.waited += dt) < 4) {
      this.time = 0;
      return;
    }
    this.clock += dt;
    // It comes on in surges: now breathing down your neck, now drawing back to roar.
    // On the last stretch it throws everything it has left.
    const last = kind.bolts ? clamp((this.vanS - this.length + 430) / 170) : 0;
    const want = (kind.bolts ? 35 : 27) - last * 13 + Math.sin(this.clock * 0.42) * (11 - last * 7);
    // It hangs back from a good driver and closes on a slow one, and every wetting tires it a little.
    const pace = clamp(kind.pace + (this.gap - want) * (this.gap > want ? 0.55 + last * 0.5 : 0.24), kind.pace * kind.mercy, 46) - Math.min(this.tries, 4) * 2.2;
    // Whoever has hit something gets a moment to back out of it.
    this.grip = (this.grip ?? 1) + (clamp(van.speed / 13, 0.3, 1) - (this.grip ?? 1)) * ease(2, dt);
    this.s += pace * this.grip * clamp(this.time / 2.5, 0.35, 1) * dt;
    stunts.fill(dt * 0.1);
    const post = Math.floor(this.vanS / POST);
    if (post > this.post) {
      this.post = post;
      stunts.fill(0.45);
      game.audio.trick(3 + post);
      ui.hud.combo({ name: `Signpost ${post}`, points: 0, count: 0 });
    }
    if (kind.bolts) this.callLightning(dt);
    ui.hud.storm({ share: this.vanS / this.length, wave: this.s / this.length, gap: Math.max(0, this.gap), name: kind.flood ? 'Flood' : 'Wave', clock: kind.side ? this.clock : null, close: this.gap < 30 });
    game.chase.shake = Math.max(game.chase.shake, clamp((34 - this.gap) / 28) * 0.75);
    if (this.vanS > this.length - 14) return this.win();
    if (this.gap < CAUGHT) this.swallow();
  }

  callLightning(dt) {
    this.bolts -= dt;
    if (this.bolts > 0 || this.vanS > this.length - 110) return;
    this.bolts = this.kind.bolts * (0.75 + Math.random() * 0.5);
    const { van } = this.game;
    const s = this.vanS + Math.max(24, van.speed * 1.55) + Math.random() * 8;
    this.boltLane = this.boltLane > 0 ? -2 : 2;
    const p = this.at(s, this.boltLane + (Math.random() - 0.5));
    // Never at the foot of a ramp, where nobody can steer.
    if (this.game.collision.ramps.some((r) => Math.hypot(r.x - p.x, r.z - p.z) < 13)) return;
    this.lightning.call(p.x, p.z);
    this.safeLane = -Math.sign(this.boltLane) * 2;
  }

  /** The gulls keep a little ahead, on the side where the lightning is not. */
  leadOn(dt) {
    const { game } = this;
    const { van, gang } = game;
    gang.riders.forEach((r, i) => {
      const lead = this.phase === 'won' ? 60 : 21 + i * 7;
      r.speed += (clamp(Math.max(van.speed, 8) + (this.vanS + lead - r.s) * 0.9, 0, 46) - r.speed) * ease(3, dt);
      r.s = Math.min(this.length + 6, r.s + r.speed * dt);
      r.wantLane = (this.safeLane ?? 0) * 0.8 + (i - 1) * 1.1;
      r.lane += (r.wantLane - r.lane) * ease(2, dt);
      const p = this.at(r.s, r.lane);
      Object.assign(r, { x: p.x, z: p.z, yaw: turnToward(r.yaw, p.yaw, ease(9, dt)) });
      r.update(dt, game.time + i * 1.7);
    });
    this.shout = (this.shout ?? 2) - dt;
    if (this.kind.dry || this.shout > 0 || this.phase !== 'run') return;
    this.shout = 4.5;
    const r = gang.riders[Math.floor(Math.random() * 3)];
    const sign = game.fame.signs.find((s) => s.left <= 0);
    if (sign) game.fame.say(sign, { model: { root: r.root } }, CHEERS[Math.floor(Math.random() * CHEERS.length)]);
  }

  swallow() {
    const { game } = this;
    this.phase = 'caught';
    this.time = 0;
    this.tries++;
    game.audio.waveBreaks();
    game.ui.hud.wash(true);
    game.stunts.crash(9);
    game.van.velocity.multiplyScalar(0.3);
  }

  caught() {
    const { game } = this;
    this.s += 14 / 60;
    if (this.time < 1.05) return;
    if (this.tries >= this.kind.tries) return this.letGo();
    if (game.mode !== 'van') game.travel.enter('van');
    const from = Math.max(8, this.post * POST);
    const p = this.at(from, 0);
    game.van.place(p.x, p.z, p.yaw);
    game.van.velocity.set(Math.sin(p.yaw) * 15, 0, Math.cos(p.yaw) * 15);
    game.chase.snapTo(game.van.position, p.yaw);
    game.stunts.boost = Math.max(game.stunts.boost, 0.7);
    this.vanS = from;
    this.aside = 0;
    this.s = from - HEAD_START;
    for (const r of game.gang.riders) r.s = from + 18;
    this.lightning.clear();
    this.bolts = 2;
    game.ui.hud.wash(false);
    const left = this.kind.tries - this.tries;
    game.ui.hud.combo({ name: left === 1 ? 'Last try' : left < 5 ? `${left} tries left` : 'Again', points: 0, count: 0 });
    this.go();
  }

  /** Three soakings are enough for a small wave: it rolls over, and the mail is only damp. */
  letGo() {
    const { game } = this;
    game.ui.hud.wash(false);
    this.reset();
    game.ui.hud.banner('Soaked!', this.kind.soaked);
    if (this.kind.side) game.sides.again = this.kind.side;
  }

  win() {
    const { game } = this;
    const { journey } = game;
    this.phase = 'won';
    this.time = 0;
    this.from = this.kind.height;
    game.ui.hud.storm(null);
    game.audio.waveBreaks();
    game.stunts.fill(1);
    game.stamps.count('wave');
    if (this.kind.side) {
      const { side } = this.kind;
      const { clock } = this;
      return side.won(clock);
    }
    if (this.kind === KINDS.finale) {
      const best = journey.records.monsoon;
      const record = this.clock < (best ?? 999);
      if (record) journey.records.monsoon = this.clock;
      if (!journey.finished) return game.moments.waveBreaks(this, () => this.holdOut());
      return game.moments.waveBreaks(this, () => {
        this.reset();
        game.rewards.add(record ? 200 : 100, 'outran the monsoon');
        journey.coins += 40;
        game.save();
      }, `${this.clock.toFixed(1)} s${record ? ', a new record!' : `, best ${best.toFixed(1)} s`}   +40 coins`);
    }
    journey.coins += 30;
    const best = journey.records.wave;
    journey.records.wave = Math.min(best ?? 999, this.clock);
    game.moments.waveBreaks(this, () => {
      game.rewards.add(150, 'outran the wave');
      game.save();
    }, `${Math.round(this.length)} metres in ${this.clock.toFixed(1)} s   +30 coins, full boost`);
  }

  won() {
    if (this.time > 3.4 && this.kind !== KINDS.finale) this.reset();
  }

  /** The end of the breakwater, the flame in hand, and one dark tower across the water. The courier says when. */
  holdOut() {
    const { game } = this;
    this.phase = 'flame';
    this.time = 0;
    game.van.velocity.set(0, 0, 0);
    game.ui.hud.banner('One last lamp', 'The gulls will fly the flame over to The Stormwatch. Say when.');
  }

  flame() {
    const { van, chase, lighthouses } = this.game;
    van.velocity.set(0, 0, 0);
    const { x, z } = lighthouses.byId('stormwatch').door;
    const yaw = Math.atan2(x - van.position.x, z - van.position.z);
    chase.yaw = turnToward(chase.yaw, yaw, 0.04);
    chase.pitch = 0.1;
    if (this.time > 25) this.crossOver();
  }

  /** What E does while all this goes on: nothing, until the very end. */
  get offer() {
    return this.phase === 'flame' ? { label: 'Send the last flame across', run: () => this.crossOver() } : null;
  }

  /** The gulls take the flame over the water, and the last lamp catches. */
  crossOver() {
    const { game } = this;
    this.reset();
    game.van.velocity.set(0, 0, 0);
    game.lights.relight(game.lighthouses.byId('stormwatch').spec, true);
  }

  get height() {
    if (this.phase === 'rise') return this.kind.height * clamp(this.time / 1.5);
    if (this.phase === 'won') return this.from * clamp(1 - this.time / 2.6);
    if (this.phase === 'flame') return 0;
    return this.kind.height;
  }

  draw() {
    // The arms always reach past the van, so the water is there to see on both sides, not only behind.
    const arms = Math.max(24, this.gap + 27 + Math.sin(this.game.time * 0.9) * 6);
    this.wave.update((s, lane) => this.ground(s, lane), this.s, arms, this.height, this.game.time);
  }

  ground(s, lane) {
    const p = this.at(s, lane + this.aside);
    const land = Math.max(0, this.game.field.sample(p.x, p.z));
    // Over a bridge the water stands on the bay, high enough to look the driver in the eye.
    p.y = Math.max(land, p.y - 6) - 0.6;
    return p;
  }

  /** A small picture of what is behind you, over the picture of what is ahead. */
  drawMirror(renderer, scene, frame) {
    const { van } = this.game;
    const { x, y, z } = van.position;
    const behind = this.at(this.s, this.aside);
    this.mirror.position.set(x, y + 2.9, z);
    this.mirror.lookAt(behind.x, y + 5, behind.z);
    this.mirror.aspect = frame.width / frame.height;
    this.mirror.updateProjectionMatrix();
    const { shadowMap } = renderer;
    const [auto, wanted] = [shadowMap.autoUpdate, shadowMap.needsUpdate];
    shadowMap.autoUpdate = shadowMap.needsUpdate = false;
    renderer.setScissorTest(true);
    renderer.setScissor(frame.x, frame.y, frame.width, frame.height);
    renderer.setViewport(frame.x, frame.y, frame.width, frame.height);
    renderer.render(scene, this.mirror);
    renderer.setScissorTest(false);
    renderer.setViewport(0, 0, innerWidth, innerHeight);
    Object.assign(shadowMap, { autoUpdate: auto, needsUpdate: wanted });
  }

  /** The sky of the last race is always the same angry dusk. */
  skyHour(hour) {
    return this.finale ? 17.7 : hour;
  }

  get step() {
    if (this.phase === 'rise') return { id: 'storm', text: 'Here it comes!' };
    if (this.phase === 'won') return { id: 'storm', text: 'You outran it!' };
    if (this.phase === 'caught') return { id: 'storm', text: 'Blub.' };
    if (this.phase === 'flame') return { id: 'storm', text: 'Press [E] to send the last flame across the water' };
    if (this.gap < 26) return { id: 'storm', text: 'It is right behind you! Hold [Shift]!' };
    return { id: 'storm', text: this.kind.flood ? 'Outrun the flood! Hold [Shift] to boost' : this.kind.bolts ? 'Outrun the wave! Steer round the glowing rings' : 'Outrun the wave! Hold [Shift] to boost' };
  }

  chaseTask() {
    if (this.phase === 'flame') {
      const { door } = this.game.lighthouses.byId('stormwatch');
      return { task: { id: 'storm', kind: 'chase', title: 'The last flame', detail: 'Six lamps are watching', x: door.x, z: door.z }, goal: { kind: 'gate', name: 'The Stormwatch', x: door.x, z: door.z, top: door.y + 9 }, route: [] };
    }
    const end = this.at(this.length, 0);
    const from = Math.floor(this.vanS / STEP) + 1;
    return {
      distance: Math.max(0, this.length - this.vanS),
      task: { id: 'storm', kind: 'chase', title: this.kind.task, detail: this.kind.detail, x: end.x, z: end.z },
      goal: { kind: 'gate', name: this.kind.goal, x: end.x, z: end.z, top: end.y + 6 },
      route: [{ x: this.game.van.position.x, z: this.game.van.position.z }, ...this.way.slice(from, from + 60)],
    };
  }
}
