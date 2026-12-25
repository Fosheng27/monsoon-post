// Parcels in motion: offers at every counter, the state of what you carry, and getting paid.
import * as THREE from '../../vendor/three.module.min.js';
import { FIRST_JOB } from './firstRound.js';
import { ISLANDERS, JOBS, TRAITS, jobById } from './deliveryJobs.js';
import { bagSize } from './journey.js';
import { regionById } from '../world/regions.js';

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
    return this.journey.bag.filter((b) => jobById(b.id).to === region);
  }

  talk(region) {
    const person = ISLANDERS[region];
    this.game.firstRound.talked();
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
      star: job.id === FIRST_JOB && !journey.delivered.length ? 'Good first parcel: short and easy' : null,
      note: `${this.roadLength(region, job.to)} by road. ${job.trait ? `${TRAITS[job.trait].label}: ${TRAITS[job.trait].hint}. ` : ''}${job.pay} coins and a can of lamp oil`,
      disabled: full,
      pick: () => this.collect(job, person),
    }));
    const night = journey.hour > 17.5 || journey.hour < 6;
    choices.push({ label: night ? 'Rest here until dawn' : 'Rest here until dusk', note: 'Time passes; so does the monsoon', pick: () => game.rest(night ? 6.4 : 17.4) });
    const text = !offers.length ? person.idle : full ? `Your bag is full, ${journey.bag.length} of ${bagSize(journey)}. Deliver a parcel first, then come back.` : offers.length > 1 ? 'Two parcels waiting. Take whichever suits your road.' : 'One parcel waiting for a steady pair of hands.';
    game.ui.dialog.open({ speaker: person.name, role: person.role, text, choices });
  }

  roadLength(from, to) {
    const { spots } = this.game.world;
    const metres = this.game.roads.findRoute(spots[from], spots[to]).length * 4;
    return metres > 950 ? `${(metres / 1000).toFixed(1)} km` : `${Math.round(metres / 50) * 50} m`;
  }

  collect(job, person) {
    const { game, journey } = this;
    journey.bag.push({ id: job.id, worth: 100, age: 0 });
    journey.tracked = `deliver:${job.id}`;
    game.audio.chime('take');
    game.ui.dialog.open({ speaker: person.name, role: person.role, text: job.ask, choices: [{ label: 'On my way', pick: () => {} }] });
    game.afterBagChange();
  }

  deliver(parcel, person) {
    const { game, journey } = this;
    const job = jobById(parcel.id);
    const share = parcel.worth / 100;
    const lucky = game.surprises.shower.bonus > 1;
    const pay = Math.max(8, Math.round(job.pay * (0.4 + 0.6 * share) * game.surprises.shower.bonus));
    journey.bag = journey.bag.filter((b) => b !== parcel);
    journey.delivered.push(job.id);
    journey.coins += pay;
    journey.oil += 1;
    if (job.gift && !journey.owned.includes(job.gift)) {
      journey.owned.push(job.gift);
      game.applyUpgrades();
    }
    if (journey.tracked === `deliver:${job.id}`) journey.tracked = null;
    game.firstRound.delivered();
    game.audio.chime('deliver');
    this.celebrate(job.to, pay);
    const state = share > 0.95 ? 'Perfect condition.' : share > 0.6 ? 'A little worse for the road.' : 'It has had a hard day.';
    game.ui.dialog.open({
      speaker: person.name, role: person.role, text: job.thanks, reward: `+${pay} coins   +1 lamp oil   ${state}${lucky ? '   Rainbow bonus!' : ''}`,
      choices: [{ label: 'Any more mail?', pick: () => this.talk(job.to) }, { label: 'Back to the road', pick: () => {} }],
    });
    game.afterBagChange();
    game.save();
  }

  /** Paper in the air, arms up, and a postmark on the whole affair. */
  celebrate(region, pay) {
    const { game } = this;
    const keeper = game.islanders.byRegion[region];
    const y = game.collision.groundAt(keeper.x, keeper.z, 1e5);
    keeper.cheer = 3;
    game.islanders.cheerNear(keeper.x, keeper.z, 26, 2.6);
    game.player.waveTime = 2.4;
    game.celebration.confetti(keeper.x, y + 1.9, keeper.z, 90);
    game.audio.cheer();
    game.ui.hud.stamp(`+${pay} coins   +1 lamp oil`);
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

  /** Over the courier's shoulder if there is room, or from whichever side is clear. */
  findShot(keeper) {
    const { game } = this;
    const y = game.collision.groundAt(keeper.x, keeper.z, 1e5);
    const from = game.body.position;
    const bearing = Math.atan2(from.x - keeper.x, from.z - keeper.z);
    const front = keeper.homeYaw;
    const clearOf = (x, z) => {
      const van = Math.hypot(game.van.position.x - x, game.van.position.z - z);
      const half = Math.hypot(game.van.position.x - (x + keeper.x) / 2, game.van.position.z - (z + keeper.z) / 2);
      return Math.min(van, half);
    };
    let best = null;
    for (const a of [bearing + 0.62, bearing - 0.62, front + 0.5, front - 0.5, front + 1, front - 1, bearing + 1.2, bearing - 1.2, front]) {
      const [x, z] = [keeper.x + Math.sin(a) * 3.7, keeper.z + Math.cos(a) * 3.7];
      const wall = game.collision.resolve({ x, y: y + 1, z }, 0.5) ? 5 : 0;
      const seen = game.collision.clearDistance(keeper.x, y + 1.5, keeper.z, Math.sin(a), Math.cos(a), 3.9);
      const score = Math.min(clearOf(x, z), 4.5) * 1.6 - wall - (seen < 3.5 ? 6 : 0) - Math.abs(Math.sin((a - front) / 2)) * 2;
      if (!best || score > best.score) best = { score, x, z };
    }
    return { eye: new THREE.Vector3(best.x, y + 1.62, best.z), look: new THREE.Vector3(keeper.x, y + 0.82, keeper.z), fov: 44, rate: 7 };
  }

  /** Rough driving shakes fragile things. */
  shake(force) {
    let hurt = 0;
    for (const parcel of this.journey.bag) {
      if (jobById(parcel.id).trait !== 'fragile') continue;
      const loss = Math.min(30, Math.max(0, force - 2) * 2.6);
      parcel.worth = Math.max(0, parcel.worth - loss);
      hurt = Math.max(hurt, loss);
    }
    if (hurt > 2) this.game.ui.hud.toast(`Careful! Fragile parcel lost ${Math.round(hurt)}%`, 'warn');
  }

  update(dt) {
    let heavy = 0;
    for (const parcel of this.journey.bag) {
      const job = jobById(parcel.id);
      if (job.trait === 'heavy') heavy++;
      if (job.trait !== 'fresh') continue;
      parcel.age += dt;
      if (parcel.age > job.limit) parcel.worth = Math.max(0, parcel.worth - dt * 0.55);
    }
    this.load = Math.min(heavy, 2);
  }
}
