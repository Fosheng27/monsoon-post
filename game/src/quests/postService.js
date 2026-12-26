// Parcels in motion: offers at every counter, the state of what you carry, and getting paid.
import * as THREE from '../../vendor/three.module.min.js';
import { FIRST_JOB } from './firstRound.js';
import { STORM_PAY } from './stormDriving.js';
import { ISLANDERS, JOBS, TRAITS, jobById } from './deliveryJobs.js';
import { bagSize } from './journey.js';
import { regionById } from '../world/regions.js';
import { wrapAngle } from '../core/mathTools.js';

/** How far the camera stands from whoever is talking, in metres. */
const REACH = 3.5;

export class PostService {
  constructor(game) {
    this.game = game;
    /** The counter being talked at, while the camera frames its keeper. */
    this.counter = null;
  }

  get journey() {
    return this.game.journey;
  }

  offersAt(region) {
    const { bag, delivered } = this.journey;
    return JOBS.filter((j) => j.from === region && !delivered.includes(j.id) && !bag.some((b) => b.id === j.id));
  }

  arrivalsFor(region) {
    return this.journey.bag.filter((b) => !b.stolen && jobById(b.id).to === region);
  }

  talk(region) {
    const person = ISLANDERS[region];
    this.counter = region;
    const arrived = this.arrivalsFor(region)[0];
    if (arrived) return this.deliver(arrived, person);
    this.showCounter(region, person);
  }

  showCounter(region, person) {
    const { game, journey } = this;
    const full = journey.bag.length >= bagSize(journey);
    const offers = this.offersAt(region);
    const choices = offers.map((job) => ({
      label: `${job.item} to ${regionById(job.to).name}`,
      star: job.id === FIRST_JOB && !journey.delivered.length ? 'Good first parcel' : null,
      note: `${this.roadLength(region, job.to)} by road. ${job.trait ? `${TRAITS[job.trait].label}: ${TRAITS[job.trait].hint}. ` : ''}${job.pay + this.farPay(job.from, job.to) + (journey.finished ? 15 : 0)} coins${journey.finished ? '' : ' and a can of lamp oil'}`,
      disabled: full,
      pick: () => this.collect(job, person),
    }));
    choices.push({ label: 'Back to the road', pick: () => {} });
    const night = journey.hour > 17.2 || journey.hour < 6;
    choices.push({ label: night ? 'Rest here until dawn' : 'Rest here until dusk', note: journey.finished ? 'No hurry. The lamps will keep' : 'Time passes; so does the monsoon', pick: () => game.season.rest(night ? 6.4 : 17.4) });
    const text = !offers.length ? (journey.finished ? person.after : `${person.idle} ${this.whereNext()}`) : full ? `Your bag is full, ${journey.bag.length} of ${bagSize(journey)}. Deliver a parcel first, then come back.` : offers.length > 1 ? 'Two parcels waiting. Take whichever suits your road.' : 'One parcel waiting for a steady pair of hands.';
    game.ui.dialog.open({ speaker: person.name, role: person.role, text, choices });
  }

  /** Nothing here: say who does have something, the nearest first. */
  whereNext() {
    const { spots } = this.game.world;
    const p = this.game.body.position;
    const [near] = Object.keys(ISLANDERS).filter((r) => this.offersAt(r).length).sort((a, b) => Math.hypot(spots[a].x - p.x, spots[a].z - p.z) - Math.hypot(spots[b].x - p.x, spots[b].z - p.z));
    if (!near) return '';
    if (!this.journey.bag.length) this.journey.tracked = `pickup:${near}`;
    return `${ISLANDERS[near].name} at ${regionById(near).name} has mail waiting.${this.journey.bag.length ? '' : ' Follow the blue line.'}`;
  }

  roadLength(from, to) {
    const { spots } = this.game.world;
    const metres = this.game.roads.findRoute(spots[from], spots[to]).length * 4;
    return metres > 950 ? `${(metres / 1000).toFixed(1)} km` : `${Math.round(metres / 50) * 50} m`;
  }

  /** Long roads pay by the kilometre. */
  farPay(from, to) {
    const { spots } = this.game.world;
    return Math.max(0, Math.round((this.game.roads.findRoute(spots[from], spots[to]).length * 4 - 700) / 30));
  }

  collect(job, person) {
    const { game, journey } = this;
    journey.bag.push({ id: job.id, worth: 100, age: 0, raided: false });
    journey.tracked = `deliver:${job.id}`;
    if (journey.bag.length > 1) {
      game.navigation.nearestDelivery();
      game.ui.hud.toast(`${journey.bag.length} parcels aboard. Tab goes from one to the next`, 'good');
    }
    game.audio.chime('take');
    game.ui.dialog.open({ speaker: person.name, role: person.role, text: job.ask, choices: [{ label: 'On my way', pick: () => game.routes.offer(job) }] });
    game.afterBagChange();
  }

  deliver(parcel, person) {
    const { game, journey } = this;
    const job = jobById(parcel.id);
    const share = parcel.worth / 100;
    const lucky = game.surprises.shower.bonus > 1;
    const wet = game.stormDriving.earned(job.id);
    game.stunts.bank();
    const stars = game.stars.award(parcel);
    const extra = game.roadside.arrived(job.id);
    const road = game.routes.settle(job.id);
    const pay = Math.max(8, Math.round((job.pay + this.farPay(job.from, job.to)) * (0.4 + 0.6 * share) * (parcel.ransom ? 0.5 : 1) * (wet ? STORM_PAY : 1) * game.surprises.shower.bonus)) + stars.coins + (extra?.coins ?? 0) + road.coins + (journey.finished ? 15 : 0);
    if (!parcel.raided) journey.gang.calm++;
    if (journey.coins + pay >= 60 && !journey.owned.some((id) => id !== 'kite') && !journey.toldShop) {
      journey.toldShop = true;
      setTimeout(() => game.ui.hud.banner('Money to burn', 'The workshops in Port Semaya and at the harbour sell a faster engine, mud tyres and more. Look for the spanner on the chart.'), 7500);
    }
    journey.bag = journey.bag.filter((b) => b !== parcel);
    journey.delivered.push(job.id);
    delete journey.stormMetres[job.id];
    journey.coins += pay;
    if (!journey.finished) journey.oil += 1;
    if (job.gift && !journey.owned.includes(job.gift)) {
      journey.owned.push(job.gift);
      game.workshop.fit();
    }
    if (journey.tracked === `deliver:${job.id}`) journey.tracked = null;
    game.firstRound.delivered();
    game.audio.chime('deliver');
    game.world.spirit.refresh(journey);
    game.fame.refresh();
    this.counter = null;
    game.renderer.toneMappingExposure = 1;
    this.cheer(job.to);
    const { from, to } = { from: game.stunts.boost, to: game.stunts.tank };
    game.stunts.fill(1);
    const note = [!stars.speed && !stars.care && !stars.style && 'One star for getting it there', extra?.text, road.text, lucky && 'Rainbow bonus', wet && 'Storm pay +50%', parcel.ransom && 'The Gulls kept half the postage', '+1 lamp oil'].filter(Boolean).join('. ');
    game.moments.delivery({ ...stars, item: job.item, who: person.name, thanks: (journey.finished && job.later) || job.thanks, note, coins: pay, fuel: { from: from / to, to: 1 } });
    game.rewards.add(100 + stars.stars * 40);
    game.rewards.unveil();
    game.moments.then(() => this.offersAt(job.to).length && this.talk(job.to));
    game.afterBagChange();
    game.save();
  }

  /** Paper in the air and arms up all along the street. */
  cheer(region) {
    const { game } = this;
    const keeper = game.islanders.byRegion[region];
    keeper.cheer = 6;
    game.islanders.cheerNear(keeper.x, keeper.z, 40, 5);
    game.celebration.confetti(keeper.x, game.collision.groundAt(keeper.x, keeper.z, 1e5) + 1.9, keeper.z, 90);
    game.audio.cheer();
  }

  /** While someone talks, look them in the face. */
  frameTalk() {
    const { game } = this;
    if (!this.counter) return;
    if (!game.ui.dialog.isOpen) {
      game.islanders.byRegion[this.counter].partner = null;
      this.counter = null;
      game.chase.hold(null);
      game.renderer.toneMappingExposure = 1;
      return;
    }
    const keeper = game.islanders.byRegion[this.counter];
    if (this.framed !== this.counter || !game.chase.scene) {
      this.framed = this.counter;
      this.shot = this.findShot(keeper);
      keeper.partner = this.shot.eye;
      game.ui.hud.root.querySelector('.banner').classList.remove('on');
    }
    // Counters stand under awnings; open the eye a little for the face.
    game.renderer.toneMappingExposure = 1.5;
    game.chase.hold(this.shot);
  }

  /** The buildings around a counter, as drawn: awnings and steps block a view though nobody bumps into them. */
  solidsNear(keeper, y, reach = REACH) {
    const at = new THREE.Vector3(keeper.x, y + 1, keeper.z);
    const sphere = new THREE.Sphere();
    const list = [];
    this.game.scene.traverseVisible((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || !o.castShadow) return;
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      sphere.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
      if (sphere.distanceToPoint(at) < reach) list.push(o);
    });
    return list;
  }

  /** Face, both shoulders and belt must all be in plain sight. */
  sees(eye, keeper, y, solids, points = [[0, 1.62], [0.42, 1.35], [-0.42, 1.35], [0, 0.85]]) {
    const [dx, dz] = [(eye.z - keeper.z) / REACH, (keeper.x - eye.x) / REACH];
    return points.every(([side, up]) => {
      const to = new THREE.Vector3(keeper.x + dx * side, y + up, keeper.z + dz * side).sub(eye);
      const reach = to.length();
      return !new THREE.Raycaster(eye, to.normalize(), 0.1, reach - 0.3).intersectObjects(solids, false).length;
    });
  }

  /** From the side, so the street or the hills stand behind the face, with nobody and nothing in the way. */
  findShot(keeper) {
    const { game } = this;
    const { collision } = game;
    const y = collision.groundAt(keeper.x, keeper.z, 1e5);
    const from = game.body.position;
    const courier = Math.atan2(from.x - keeper.x, from.z - keeper.z);
    const shots = [];
    for (let turn = -1.25; turn <= 1.25; turn += 0.125) {
      const a = keeper.homeYaw + turn;
      const [sin, cos] = [Math.sin(a), Math.cos(a)];
      const [x, z] = [keeper.x + sin * REACH, keeper.z + cos * REACH];
      let score = Math.min(collision.clearDistance(keeper.x, y + 1.5, keeper.z, -sin, -cos, 16), 16) / 5 - Math.abs(Math.abs(turn) - 1.1) * 5;
      if (collision.resolve({ x, y: y + 1, z }, 0.5) || collision.clearDistance(keeper.x, y + 1.5, keeper.z, sin, cos, REACH) < REACH - 0.4) score -= 9;
      // The courier may share the picture, but not stand in it.
      if (game.mode === 'foot') score -= Math.max(0, 0.62 - Math.abs(wrapAngle(a - courier))) * 16;
      for (const t of [0.35, 0.7, 1]) if (Math.hypot(game.van.position.x - keeper.x - sin * REACH * t, game.van.position.z - keeper.z - cos * REACH * t) < 3) score -= 4;
      score -= Math.max(0, game.field.sample(x, z) - y - 0.6) * 5;
      shots.push({ score, eye: new THREE.Vector3(x, Math.max(y + 1.62, game.field.sample(x, z) + 0.7), z) });
    }
    shots.sort((a, b) => b.score - a.score);
    const inTheWay = this.solidsNear(keeper, y);
    const { eye } = shots.find((s) => this.sees(s.eye, keeper, y, inTheWay)) ?? shots.find((s) => this.sees(s.eye, keeper, y, inTheWay, [[0, 1.62], [0, 1.85]])) ?? shots[0];
    return { eye, look: new THREE.Vector3(keeper.x, y + 0.68, keeper.z), fov: 44, rate: 7 };
  }

  /** Rough driving shakes fragile things. */
  shake(force) {
    let hurt = 0;
    for (const parcel of this.journey.bag) {
      if (parcel.stolen) continue;
      if (jobById(parcel.id).trait !== 'fragile') continue;
      const loss = Math.min(30, Math.max(0, force - 2) * 2.6);
      parcel.worth = Math.max(0, parcel.worth - loss);
      hurt = Math.max(hurt, loss);
    }
    if (hurt > 2 && this.warned !== this.journey.delivered.length) {
      this.warned = this.journey.delivered.length;
      this.game.ui.hud.toast(`Careful! Fragile parcel lost ${Math.round(hurt)}%: hard knocks cost coins`, 'warn');
    }
  }

  update(dt) {
    // Nothing goes off while somebody is talking.
    if (this.game.ui.dialog.isOpen) return;
    let heavy = 0;
    for (const parcel of this.journey.bag) {
      if (parcel.stolen) continue;
      const job = jobById(parcel.id);
      if (job.trait === 'heavy') heavy++;
      if (job.trait !== 'fresh') continue;
      parcel.age += dt;
      if (parcel.age > job.limit) parcel.worth = Math.max(0, parcel.worth - dt * 0.55);
    }
    this.load = Math.min(heavy, 2);
  }
}
