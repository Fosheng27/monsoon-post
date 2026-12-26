// The Gull Gang: now and then a delivery is ambushed, the parcel snatched, and the road to its owner becomes a chase.
import * as THREE from '../../vendor/three.module.min.js';
import { GullRider, createFishBox, createStolenParcel } from '../actors/gullScooters.js';
import { jobById } from './deliveryJobs.js';
import { clamp, ease, turnToward, wrapAngle } from '../core/mathTools.js';

const STEP = 4;
const HORN_REACH = 14;
/** Honk at this range before the snatch and they never get their hands on it. */
const SHOO_REACH = 8.5;
const HORN_REST = 4;
/** Seconds in which a thief with a fresh fright or a fresh parcel cannot be caught. */
const GETAWAY = 2.8;
/** How near counts as a hit, in metres from the middle of the van; a boost reaches further. */
const RAM = 4;
const BOOST_RAM = 5;
/** The stretch in which lighting the boost takes a thief by surprise. */
const POUNCE = [6, 34];
/** Seconds of winking before a swerve. */
const SIGNAL = 0.75;
/** Samples of road past the customer before the gang turns back. */
const LAP = 45;
const FRIGHT = 1.3;
/** Each raid has its own trick, and its own words for it. */
const TRICKS = {
  weave: { title: 'They weave like eels', boast: ['Finders squawkers!', 'Mine now! Mine!', 'Can\'t catch a gull!'] },
  fish: { title: 'Mind the flying kippers', boast: ['Have a kipper!', 'Fresh today!', 'Slippery, eh?'] },
  muffs: { title: 'Earmuffs! No horn will help you', boast: ['WHAT? CAN\'T HEAR YOU!', 'La la la la!', 'Honk all you like!'] },
  toss: { title: 'They pass it about', boast: ['Catch!', 'You have it!', 'Not me, them!'] },
  sprint: { title: 'Fast, but short of breath', boast: ['Zoooom!', 'Pedal to the... puff', 'Wheeze...'] },
};
const ORDER = ['weave', 'fish', 'muffs', 'toss', 'sprint'];
const WINS = ['drops it and pedals home.', 'trips over a chicken and lets go.', 'is late for supper anyway.', 'says it was only a joke.', 'has forgotten what the parcel was for.'];
const LOSSES = ['They took the stamps and threw the parcel back.', 'They ate the string and got bored.', 'Not worth it, they said, and kept half the postage.'];

export class GullGang {
  constructor(game) {
    this.game = game;
    this.riders = [0, 1, 2].map((i) => new GullRider(game.scene, game.collision, i));
    this.flying = createStolenParcel();
    this.flying.visible = false;
    game.scene.add(this.flying);
    this.fish = Array.from({ length: 4 }, () => {
      const m = createFishBox();
      m.visible = false;
      game.scene.add(m);
      return { mesh: m, age: 99, at: new THREE.Vector3(), from: new THREE.Vector3() };
    });
    this.phase = 'idle';
    this.time = 0;
  }

  /** True while the parcel is in the wrong hands. */
  get chasing() {
    return this.phase === 'chase';
  }

  get active() {
    return this.phase === 'approach' || this.phase === 'chase';
  }

  reset() {
    for (const parcel of this.game.journey.bag) delete parcel.stolen;
    for (const r of this.riders) r.root.visible = r.parcel.visible = false;
    for (const f of this.fish) f.mesh.visible = false;
    this.flying.visible = false;
    this.toss = null;
    this.phase = 'idle';
    this.game.ui?.hud.chip(null);
    this.game.afterBagChange();
  }

  /** Do they fancy the next parcel? Asked by the route panel, which then says so. */
  get interested() {
    const { gang, lesson } = this.game.journey;
    return !!gang.met && lesson.over && (gang.calm >= 1 || Math.random() < 0.55);
  }

  /** Somebody asked for a raid on this parcel? Decided once, when it is picked up. */
  marked(parcel) {
    const { gang, lesson } = this.game.journey;
    if (parcel.raided) return false;
    // The road was chosen from a panel that said where they wait.
    const waiting = this.game.routes.gullsOn(parcel.id);
    if (waiting !== null) return waiting;
    if (!gang.met) return true;
    if (parcel.raid === undefined) parcel.raid = lesson.over && (gang.calm >= 1 || Math.random() < 0.55);
    return parcel.raid;
  }

  look() {
    const { game } = this;
    const { journey, van, navigation } = game;
    const { task } = navigation;
    if (game.mode !== 'van' || task?.kind !== 'deliver' || game.storm.active || game.roadside.step || game.surprises.race.run || game.lampRuns.run || game.front.covers(van.position) || van.speed < 9 || !van.onRoad || !van.grounded || game.roads.nearest(van.position.x, van.position.z)?.road.cut) return;
    const parcel = journey.bag.find((b) => `deliver:${b.id}` === task.id);
    if (!parcel || !this.marked(parcel)) return;
    const first = !journey.gang.met;
    const driven = parcel.driven ?? 0;
    const due = first ? driven > (journey.lesson.jumped ? 150 : 260) : driven > 170 + (jobById(parcel.id).pay * 37) % 260;
    if (!due || navigation.distance < (first ? 300 : 400)) return;
    this.ambush(parcel, first);
  }

  /** The way they flee: along the courier's own road first, so a chase is never a detour, then wherever the road goes. */
  escapeRoute() {
    const { game } = this;
    const { roads, navigation, van } = game;
    const way = roads.findRoute(van.position, navigation.goal).slice();
    // The search may start at a sample just behind the van; that is fine, riders come from there anyway.
    const near = roads.nearestAnywhere(way.at(-1).x, way.at(-1).z, false, false);
    const before = way.at(-2) ?? van.position;
    let forward = near.p.dx * (way.at(-1).x - before.x) + near.p.dz * (way.at(-1).z - before.z) >= 0;
    let { road, index } = near;
    const home = way.length;
    while (way.length < home + LAP) {
      const end = forward ? road.points.length - 1 : 0;
      way.push(...roads.slicePoints(road, index, end).slice(1));
      const node = roads.nodes[forward ? road.to : road.from];
      // Never into a dead end if there is another way: thieves know the island.
      const others = node.links.filter((l) => !l.road.foot && l.road !== road);
      const through = others.filter((l) => roads.nodes[l.to].links.filter((k) => !k.road.foot).length > 1);
      const ways = through.length ? through : others;
      const link = ways.length ? ways[Math.floor(Math.random() * ways.length)] : node.links.find((l) => l.road === road);
      road = link.road;
      forward = link.forward;
      index = forward ? 0 : road.points.length - 1;
    }
    // Then they circle: up and down the road past the customer, so nobody is ever led far from the doorstep.
    way.length = Math.min(way.length, home + LAP);
    const lap = way.slice(Math.max(0, home - LAP));
    for (let back = true; way.length < 620; back = !back) way.push(...(back ? lap.slice(0, -1).reverse() : lap.slice(1)));
    // Some road behind the van for the riders to arrive on.
    const a = way[0];
    const b = way.find((q) => Math.hypot(q.x - a.x, q.z - a.z) > 2) ?? a;
    const start = roads.nearestAnywhere(a.x, a.z, false, false);
    const back = start.p.dx * (b.x - a.x) + start.p.dz * (b.z - a.z) >= 0 ? -1 : 1;
    const lead = [];
    for (let i = 1; i <= 14; i++) {
      const p = start.road.points[start.index + back * i];
      if (!p) break;
      lead.unshift(p);
    }
    return lead.concat(way);
  }

  ambush(parcel, first) {
    const { game } = this;
    const { journey, van } = game;
    parcel.raided = true;
    this.path = this.escapeRoute();
    this.parcel = parcel;
    this.first = first;
    const { met } = journey.gang;
    this.trick = met < ORDER.length ? ORDER[met] : ORDER.filter((t) => t !== this.trick)[Math.floor(Math.random() * (ORDER.length - 1))];
    const lead = journey.gang.met % 3;
    this.crew = [this.riders[lead], this.riders[(lead + 1) % 3]];
    this.thief = this.crew[0];
    this.vanS = this.project(van.position, 0, this.path.length);
    this.crew.forEach((r, i) => {
      Object.assign(r, { s: Math.max(1, this.vanS - 30 - i * 5), lane: i ? 3 : -3, wantLane: i ? 3 : -3, speed: van.speed + 8, stagger: 0, stunned: 0, signal: 0, swerve: 1.5, wobble: 0, spin: 0, hop: 0, hopV: 0, cheer: 0, hurt: 0, puff: 0 });
      this.place(r, 1);
      r.root.visible = true;
    });
    this.phase = 'approach';
    this.time = 0;
    this.gone = 0;
    this.horn = 0;
    this.speech = 0;
    journey.gang.met++;
    journey.gang.calm = 0;
    // A courier who has just been robbed meets a slightly wearier gang. Nobody mentions it.
    this.mercy = Math.min(3, journey.gang.mercy ?? 0);
    this.nerve = this.full = first || this.mercy ? 1 : 2;
    this.limit = (first ? 85 : 52) + this.mercy * 10;
    this.pounced = 0;
    this.nextToss = 5;
    game.audio.cackle();
    const truce = journey.finished && !journey.tally.truce;
    if (truce) journey.tally.truce = 1;
    game.ui.hud.banner(truce ? 'The truce is over!' : 'The Gull Gang!', truce ? 'They helped you once. Business is business. Honk with H!' : first ? 'Scooters behind you. They want your parcel!' : `${TRICKS[this.trick].title}. ${this.trick === 'muffs' ? 'Swerve and boost away!' : 'Honk with H just as they reach you!'}`);
  }

  /** Distance along the escape path of whatever is nearest to a point. */
  project(p, from, to) {
    let best = clamp(Math.floor(from), 0, this.path.length - 1);
    let bestD = Infinity;
    const { velocity: v, speed } = this.game.van;
    for (let i = Math.max(0, Math.floor(from)); i < Math.min(this.path.length, to); i++) {
      const [q, r] = [this.path[i], this.path[Math.min(i + 1, this.path.length - 1)]];
      // Where the path doubles back over itself, the half that runs the van's way is the one it is on.
      const against = speed > 4 && (r.x - q.x) * v.x + (r.z - q.z) * v.z < 0;
      const d = (q.x - p.x) ** 2 + (q.z - p.z) ** 2 + (against ? 60 : 0);
      if (d < bestD) [bestD, best] = [d, i];
    }
    const [a, b] = [this.path[best], this.path[Math.min(best + 1, this.path.length - 1)]];
    const run = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return best * STEP + clamp(((p.x - a.x) * (b.x - a.x) + (p.z - a.z) * (b.z - a.z)) / run, -STEP, STEP);
  }

  /** Put a rider on the path at its own distance and lane. */
  place(r, dt) {
    const at = clamp(r.s / STEP, 0, this.path.length - 2.01);
    const i = Math.floor(at);
    const [a, b, c] = [this.path[i], this.path[i + 1], this.path[Math.min(i + 3, this.path.length - 1)]];
    const t = at - i;
    const [dx, dz] = [c.x - a.x, c.z - a.z];
    const run = Math.hypot(dx, dz) || 1;
    r.lane += (r.wantLane - r.lane) * ease(this.phase === 'chase' ? 1.9 : 3.2, dt);
    r.x = a.x + (b.x - a.x) * t - (dz / run) * r.lane;
    r.z = a.z + (b.z - a.z) * t + (dx / run) * r.lane;
    r.yaw = dt >= 1 ? Math.atan2(dx, dz) : turnToward(r.yaw, Math.atan2(dx, dz) - clamp((r.wantLane - r.lane) * 0.09, -0.3, 0.3), ease(9, dt));
  }

  say(text, seconds = 2.6) {
    this.words = text;
    this.speech = seconds;
  }

  /** H in the van: gulls hate a good horn. */
  honk() {
    if (!this.active || this.horn > 0) return;
    const p = this.game.van.position;
    // A ship's horn carries twice as far as a van's.
    const loud = this.game.journey.wear.horn === 'foghorn' ? 2 : 1;
    const near = this.crew.filter((r) => Math.hypot(r.x - p.x, r.z - p.z) < HORN_REACH * loud);
    if (!near.length) return;
    this.horn = HORN_REST;
    if (this.trick === 'muffs') return this.say(TRICKS.muffs.boast[0]);
    for (const r of near) r.startle(0.9);
    this.game.audio.clonk();
    if (this.phase === 'approach' && !this.first) {
      if (near.some((r) => Math.hypot(r.x - p.x, r.z - p.z) < SHOO_REACH * loud)) return this.shooed();
      this.game.ui.hud.toast('Too soon! Let them come closer', 'warn');
    }
    if (this.phase === 'chase' && near.includes(this.thief) && this.catchable) this.rattle('Honk!');
  }

  get catchable() {
    return this.phase === 'chase' && this.time > 0.9 && this.thief.hurt <= 0;
  }

  get closest() {
    const p = this.game.van.position;
    return Math.min(...this.crew.map((r) => Math.hypot(r.x - p.x, r.z - p.z)));
  }

  shooed(how = 'Shooed!') {
    const { game } = this;
    this.phase = 'scatter';
    this.time = 0;
    game.ui.hud.chip(null);
    game.stunts.trick(how === 'Shooed!' ? 'Gang shooed off' : 'Gang outrun', 400, 0.6);
    game.journey.coins += 6;
    game.rewards.add(50, 'gang shaken off');
    game.ui.hud.banner(how, 'Not one feather on your parcel. (+6 coins)');
  }

  /** The thief loses a bit of courage. */
  rattle(how) {
    const { game, thief } = this;
    this.nerve--;
    // Hit once, the scooter staggers about right in front of the bumper: finish the job.
    thief.hurt = FRIGHT;
    thief.stagger = 3;
    game.stunts.trick(how, how === 'Honk!' ? 150 : 260, 0.2);
    game.celebration.confetti(thief.x, thief.root.position.y + 1.4, thief.z, 14, new THREE.Vector3(Math.sin(thief.yaw), 0, Math.cos(thief.yaw)).multiplyScalar(thief.speed));
    this.say(['Squawk!', 'My feathers!', 'Oi! Rude!', 'Mind the paint!'][Math.floor(Math.random() * 4)], 1.6);
    if (this.nerve <= 0) this.win();
  }

  snatch() {
    const { game, parcel, thief } = this;
    parcel.stolen = true;
    game.afterBagChange();
    this.throwParcel(this.roof(), () => this.rack(this.thief), 0.55, () => (this.thief.parcel.visible = true));
    this.phase = 'chase';
    this.time = 0;
    thief.cheer = 1.6;
    game.audio.cackle();
    this.say(TRICKS[this.trick].boast[0]);
    game.ui.hud.banner('Parcel snatched!', `${thief.name} has it. ${this.trick === 'muffs' ? 'Ram the scooter!' : 'Ram the scooter, or get close and honk!'}`);
    game.stunts.fill(0.6);
    game.navigation.timer = 0;
  }

  roof() {
    const { position: p } = this.game.van;
    return new THREE.Vector3(p.x, p.y + 2.5, p.z);
  }

  rack(r) {
    return new THREE.Vector3(r.x - Math.sin(r.yaw) * 0.9, r.root.position.y + 1, r.z - Math.cos(r.yaw) * 0.9);
  }

  throwParcel(from, to, seconds, done) {
    this.toss = { from, to, seconds, age: 0, done };
    this.flying.visible = true;
  }

  win() {
    const { game, thief, parcel } = this;
    const { journey } = game;
    delete parcel.stolen;
    thief.parcel.visible = false;
    this.throwParcel(this.rack(thief), () => this.roof(), 0.7, () => game.afterBagChange());
    this.phase = 'beaten';
    this.time = 0;
    thief.startle(1.6);
    const coins = 10 + Math.max(0, Math.round((this.limit - this.gone) / 8));
    journey.coins += coins;
    journey.gang.won++;
    journey.gang.mercy = Math.max(0, this.mercy - 1);
    game.stunts.trick('Parcel saved', 500, 1);
    game.audio.clonk();
    game.celebration.confetti(thief.x, thief.root.position.y + 1.5, thief.z, 90, game.van.velocity);
    this.say('I want my mum!', 4);
    game.ui.hud.chip(null);
    const best = journey.records.catch;
    const record = best && this.gone < best ? `NEW RECORD: caught in ${this.gone.toFixed(1)} s` : null;
    journey.records.catch = Math.min(best ?? 999, this.gone);
    game.moments.parcelSaved({ thief, record, line: `${thief.name} ${WINS[this.first ? 0 : Math.floor(Math.random() * WINS.length)]}  +${coins} coins, full boost` });
    game.rewards.add(80, 'parcel saved');
    game.navigation.timer = 0;
    game.save();
  }

  /** They keep half the postage and throw the parcel back: a poorer round, never a stuck one. */
  lose() {
    const { game, thief, parcel } = this;
    delete parcel.stolen;
    parcel.ransom = true;
    game.journey.gang.mercy = this.mercy + 1;
    for (const r of this.riders) r.parcel.visible = false;
    this.throwParcel(this.rack(thief), () => this.roof(), 1.1, () => game.afterBagChange());
    this.phase = 'gloat';
    this.time = 0;
    for (const r of this.crew) r.cheer = 5;
    game.audio.cackle();
    this.say('Keep the box, we keep the stamps!', 4);
    game.ui.hud.chip(null);
    game.ui.hud.banner('They got away', `${LOSSES[Math.floor(Math.random() * LOSSES.length)]} It pays half, but it still counts.`);
    game.navigation.timer = 0;
    game.save();
  }

  update(dt) {
    this.time += dt;
    this.horn = Math.max(0, this.horn - dt);
    this.speech -= dt;
    this.flyParcel(dt);
    this.updateFish(dt);
    if (this.phase === 'idle') {
      this.countRoad(dt);
      return this.look();
    }
    const { game } = this;
    const { van } = game;
    this.vanS = this.project(van.position, this.vanS / STEP - 12, this.vanS / STEP + 60);
    this[{ approach: 'approach', chase: 'chase' }[this.phase] ?? 'retire'](dt);
    if (this.phase === 'idle') return;
    this.crew.forEach((r, i) => {
      for (const k of ['hurt', 'stagger', 'stunned']) r[k] = Math.max(0, r[k] - dt);
      r.s += r.speed * dt;
      this.place(r, dt);
      r.away = Math.hypot(r.x - van.position.x, r.z - van.position.z);
      this.touch(r, i, dt);
      r.update(dt, game.time + i * 1.7);
    });
  }

  countRoad(dt) {
    const { mode, van, journey, navigation } = this.game;
    if (mode !== 'van') return;
    for (const parcel of journey.bag) if (navigation.task?.id === `deliver:${parcel.id}`) parcel.driven = (parcel.driven ?? 0) + Math.max(0, van.speed) * dt;
  }

  approach(dt) {
    const { van } = this.game;
    this.crew.forEach((r, i) => {
      const gap = r.s - this.vanS;
      const want = gap < -4 ? Math.max(van.speed, 6) + 9 + i : Math.max(van.speed, 5) + (0.5 - gap) * 1.4;
      // A boosted van is faster than any scooter, so running away is an answer too.
      r.speed += (Math.min(want, this.first ? 60 : 30) - r.speed) * ease(4, dt);
      r.wantLane = (i ? 1 : -1) * (gap > -3 && this.time > 2.6 ? 1.9 : 3.1);
    });
    if (!this.first) {
      const { closest } = this;
      this.game.ui.hud.chip(this.trick === 'muffs' ? 'Earmuffs!' : closest < SHOO_REACH ? 'HONK NOW! [H]' : `Gulls ${Math.round(closest)} m behind`, this.trick === 'muffs' ? 'Boost away: Shift' : closest < SHOO_REACH ? 'or boost away' : `Honk under ${Math.round(SHOO_REACH)} m`);
    }
    const beside = Math.abs(this.thief.s - this.vanS) < 3.2;
    // A courier who boosts away in time keeps the parcel; anyone else is robbed in the end.
    if (!this.first && this.game.van.boosting && this.time > 2 && this.thief.s < this.vanS - 26) return this.shooed('Outrun!');
    if ((beside && this.time > (this.first ? 3.4 : 5.2)) || (this.time > (this.first ? 7 : 9) && this.thief.s > this.vanS - 9)) this.snatch();
  }

  chase(dt) {
    const { game, thief } = this;
    const { van } = game;
    this.gone += dt;
    const gap = thief.s - this.vanS;
    // Slower than a van at full tilt, much slower than a boost, and never able to resist waiting for an audience.
    const legs = 24.5 * van.power * ((this.first ? 0.72 : 0.85) - this.mercy * 0.05);
    let want = gap < 0 ? legs + 3 : gap < 22 ? legs : gap < 45 ? legs * 0.84 : gap < 90 ? legs * 0.62 : legs * 0.42;
    if (this.trick === 'sprint') {
      thief.puff = (thief.puff + dt) % 6.5;
      if (thief.puff < 3) want *= 1.16;
      else if (thief.puff > 4) want *= 0.6;
      if (this.speech < -2) this.say(TRICKS.sprint.boast[thief.puff < 3 ? 0 : 2]);
    }
    // The getaway: whoever has just grabbed the parcel finds a gear nobody knew the scooter had.
    const fleeing = this.time < GETAWAY;
    if (fleeing) want = Math.max(van.speed, legs * 0.8) + 13;
    this.pounce(gap, dt);
    if (thief.stunned > 0) want = Math.min(want, legs * 0.6);
    if (thief.stagger > 0) want = Math.min(want, clamp(van.speed * 0.72, 6, 13));
    thief.speed += (want - thief.speed) * ease(fleeing || thief.stagger > 0 ? 5 : 2.2, dt);
    this.swerve(thief, dt);
    this.aimHelp(thief, gap, dt);
    const mate = this.crew.find((r) => r !== thief);
    const mateGap = mate.s - this.vanS;
    const post = this.trick === 'fish' ? 19 : gap + 2;
    mate.speed += (Math.max(4, Math.max(van.speed, 8) + (post - mateGap) * 0.8) - mate.speed) * ease(2, dt);
    mate.wantLane = thief.wantLane > 0 ? -1.9 : 1.9;
    if (this.trick === 'fish' && this.gone > 2.5 && mateGap > 9 && mateGap < 40) this.dropFish(mate, dt);
    if (this.trick === 'toss' && this.gone > this.nextToss && thief.stagger <= 0 && !this.toss) this.passOn(mate);
    if (this.speech < -5) this.say(TRICKS[this.trick].boast[1 + Math.floor(Math.random() * 2)]);
    this.report(gap);
    const lost = this.first ? this.gone > this.limit : this.gone > this.limit || (gap > 230 && this.gone > 12);
    if (lost) this.lose();
  }

  /** Swerves are announced: an arm goes out, the lamp winks, and only then does the scooter change sides. */
  swerve(r, dt) {
    r.swerve -= dt;
    const next = Math.abs(r.wantLane) < 0.5 ? this.gone % 2 > 1 ? 1 : -1 : -Math.sign(r.wantLane);
    r.signal = r.swerve < SIGNAL && r.stagger <= 0 ? next : 0;
    if (r.swerve > 0 || r.stagger > 0) return;
    r.wantLane = next * (this.trick === 'weave' ? 2.1 : 1.4);
    r.swerve = this.trick === 'weave' ? 2.1 : 3.4;
  }

  /** Light the boost at the right distance and the thief looks round, sees the van, and forgets to ride. */
  pounce(gap, dt) {
    const { van, stunts, audio } = this.game;
    const fresh = van.boosting && !this.wasBoosting;
    this.wasBoosting = van.boosting;
    this.pounced -= dt;
    if (!fresh || !this.catchable || this.pounced > 0 || gap < POUNCE[0] || gap > POUNCE[1]) return;
    this.pounced = 4;
    this.thief.stunned = 2.6;
    this.thief.cheer = 0;
    stunts.trick('Pounce', 150, 0.25);
    audio.squawk();
    this.say('Eep!', 1.4);
  }

  /** Close behind and nearly lined up, the wheel leans a little toward the scooter. Steering away switches it off. */
  aimHelp(r, gap, dt) {
    const { van, input } = this.game;
    if (this.game.mode !== 'van' || !van.grounded || gap < 2 || gap > 32 || !this.catchable) return;
    const [dx, dz] = [r.x - van.position.x, r.z - van.position.z];
    const off = wrapAngle(Math.atan2(dx, dz) - van.yaw);
    if (Math.abs(off) > 0.42 || (input.turn && Math.sign(-input.turn) !== Math.sign(off))) return;
    van.yaw += clamp(off * 2.4, -0.62, 0.62) * dt * (van.boosting ? 1.4 : 1);
  }

  passOn(mate) {
    const from = this.thief;
    this.nextToss = this.gone + 7 + Math.random() * 3;
    from.parcel.visible = false;
    this.say('Catch!', 1.8);
    this.thief = mate;
    this.throwParcel(this.rack(from), () => this.rack(this.thief), 0.8, () => (this.thief.parcel.visible = this.phase === 'chase'));
  }

  report(gap) {
    const { hud } = this.game.ui;
    // The same metres as on the card and the marker.
    const p = this.game.body.position;
    const away = Math.hypot(this.thief.x - p.x, this.thief.z - p.z);
    const hearts = '\u25cf'.repeat(this.nerve) + '\u25cb'.repeat(this.full - this.nerve);
    hud.chip(`${this.thief.name.split(' ')[0]} ${hearts}`, `${Math.max(0, Math.ceil(this.limit - this.gone))} s   ${gap > 0 ? `${away < 20 ? Math.round(away) : Math.round(away / 10) * 10} m ahead` : 'behind you!'}`);
  }

  /** What the card says to do, and what the T key explains. */
  get step() {
    if (this.phase === 'approach' && this.trick === 'muffs') return { id: 'gang-near', text: 'Earmuffs! Hold [Shift] and get away from them' };
    const p = this.game.body.position;
    if (this.phase === 'approach') return { id: 'gang-near', text: this.first ? 'Keep driving! The Gull Gang is after your parcel. Get ready to chase' : this.horn > 0 ? 'Too soon! Hold on to your parcel' : this.closest < SHOO_REACH ? 'NOW! Press [H]!' : 'Wait for it... then honk with [H]' };
    const away = Math.hypot(this.thief.x - p.x, this.thief.z - p.z);
    if (this.game.mode !== 'van') {
      const { position: v } = this.game.van;
      return { id: 'gang', text: Math.hypot(v.x - p.x, v.z - p.z) > 22 ? 'Press [V] to call the van, then chase them!' : 'Get back in the van! Press [E] beside it' };
    }
    if (this.time < GETAWAY) return { id: 'gang', text: 'Chase them! Follow the blue line' };
    if (this.thief.stagger > 0) return { id: 'gang', text: 'Got them wobbling! Hit them again!' };
    const { yaw } = this.game.van;
    const inFront = (this.thief.x - p.x) * Math.sin(yaw) + (this.thief.z - p.z) * Math.cos(yaw) > away * 0.8;
    if (inFront && away > POUNCE[0] && away < POUNCE[1] - 4 && this.game.stunts.boost > 0.1) return { id: 'gang', text: 'NOW! Hold [Shift] and ram them!' };
    if (away < HORN_REACH && this.trick === 'muffs') return { id: 'gang', text: 'Earmuffs! Hold [Shift] and ram the scooter!' };
    if (away < HORN_REACH) return { id: 'gang', text: this.horn > 0 ? 'Ram the scooter!' : 'Press [H] to honk, or ram the scooter!' };
    // Said once and then left alone until there is something worth burning.
    this.dry = this.game.stunts.boost < (this.dry ? 0.35 : 0.05) && !this.game.van.boosting;
    if (this.dry) return { id: 'gang', text: 'Tank empty! Grab letters and jump ramps for more boost' };
    return { id: 'gang', text: `Hold [Shift] to boost and catch ${this.thief.name}!` };
  }

  /** Bumpers and scooters: a shove, a squawk and nobody hurt. */
  touch(r, i) {
    const { van } = this.game;
    if (!this.active) return;
    const [dx, dz] = [r.x - van.position.x, r.z - van.position.z];
    const d = Math.hypot(dx, dz);
    const reach = van.boosting ? BOOST_RAM : RAM;
    if (d > reach || this.game.mode !== 'van' || r.hop > 2.2) return;
    const [sin, cos] = [Math.sin(van.yaw), Math.cos(van.yaw)];
    const ahead = dx * sin + dz * cos;
    if (d < 2.5) r.s += (ahead > 0 ? 1 : -1) * (2.5 - d) * 0.5;
    // The wide reach is for bumpers, not for scooters riding quietly alongside.
    if (d > 2.7 && (ahead < 0 || van.speed < r.speed - 1)) return;
    if (this.phase !== 'chase' || r.hurt > 0 || this.time < GETAWAY) return;
    r.startle(1.1);
    r.hurt = FRIGHT;
    r.speed = Math.max(r.speed, van.speed + 2);
    this.game.audio.clonk();
    this.game.chase.shake = 0.7;
    if (r === this.thief) this.rattle('Scooter bumped');
    else this.game.stunts.trick('Gull bowled over', 120, 0.12);
  }

  dropFish(mate, dt) {
    this.fishWait = (this.fishWait ?? 0) - dt;
    if (this.fishWait > 0) return;
    this.fishWait = 2.3 + Math.random();
    const f = this.fish.reduce((a, b) => (a.age > b.age ? a : b));
    f.age = 0;
    f.hit = false;
    f.from.copy(this.rack(mate));
    f.at.set(mate.x - Math.sin(mate.yaw) * 3, 0, mate.z - Math.cos(mate.yaw) * 3);
    f.at.y = this.game.collision.groundAt(f.at.x, f.at.z, 1e5) + 0.03;
    f.mesh.visible = true;
    mate.cheer = 0.6;
  }

  updateFish(dt) {
    const { van, mode, ui, audio, dust } = this.game;
    for (const f of this.fish) {
      if (!f.mesh.visible) continue;
      f.age += dt;
      const t = clamp(f.age / 0.5);
      f.mesh.position.lerpVectors(f.from, f.at, t);
      f.mesh.position.y += Math.sin(t * Math.PI) * 1.5;
      f.mesh.rotation.y = (1 - t) * 7;
      f.mesh.scale.setScalar(clamp((9 - f.age) * 2));
      if (f.age > 9) f.mesh.visible = false;
      if (t < 1 || f.hit || mode !== 'van' || !van.grounded || Math.hypot(van.position.x - f.at.x, van.position.z - f.at.z) > 2) continue;
      f.hit = true;
      f.age = Math.max(f.age, 8.4);
      van.greased = 0.8;
      audio.clonk();
      dust.splash(van.position);
      ui.hud.toast('Kippered! Steer round the fish', 'warn');
    }
  }

  flyParcel(dt) {
    const { toss } = this;
    if (!toss) return;
    toss.age += dt;
    const t = clamp(toss.age / toss.seconds);
    this.flying.position.lerpVectors(toss.from, toss.to(), t);
    this.flying.position.y += Math.sin(t * Math.PI) * 2.2;
    this.flying.rotation.set(t * 9, t * 6, 0);
    if (t < 1) return;
    this.toss = null;
    this.flying.visible = false;
    toss.done();
  }

  /** After the chase: beaten thieves dawdle and wobble, winners tear off laughing; both are gone round the bend. */
  retire(dt) {
    const { van } = this.game;
    const beaten = this.phase === 'beaten';
    for (const r of this.crew) {
      const wrecked = beaten && r === this.thief && this.time < 4.5;
      if (wrecked) {
        r.spin = this.time < 1.3 ? this.time * 9.7 : 0;
        r.wobble = Math.max(r.wobble, 0.55);
        r.wantLane = 6.2;
      }
      const want = wrecked ? Math.max(0, 12 - this.time * 6) : beaten || this.phase === 'scatter' ? 31 : 34;
      r.speed += (want - r.speed) * ease(2.4, dt);
      if (!wrecked) r.wantLane = clamp(r.wantLane, -2, 2);
    }
    const away = Math.min(...this.crew.map((r) => Math.hypot(r.x - van.position.x, r.z - van.position.z)));
    if ((this.time > 5 && away > 130) || this.time > 14) {
      for (const r of this.crew) r.root.visible = false;
      this.phase = 'idle';
    }
  }

  /** While the parcel is gone, the blue line and the marker belong to the thief. */
  chaseTask() {
    const { thief, parcel } = this;
    const from = Math.max(0, Math.floor(this.vanS / STEP));
    const to = Math.max(from + 1, Math.floor(thief.s / STEP));
    return {
      task: { id: 'chase', kind: 'chase', title: `Stolen: ${jobById(parcel.id).item}`, detail: `${thief.name} of the Gull Gang`, x: thief.x, z: thief.z },
      goal: { kind: 'thief', name: this.speech > 0 ? `\u201c${this.words}\u201d` : thief.name, x: thief.x, z: thief.z, top: thief.root.position.y + 2.7 },
      // The line runs on past the scooter, so there is always road to read ahead.
      route: [{ x: this.game.van.position.x, z: this.game.van.position.z }, ...this.path.slice(from + 1, to + 23)],
    };
  }
}
