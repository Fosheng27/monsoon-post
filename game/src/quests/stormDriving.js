// Work inside the storm front: lightning to steer round, and half as much again for mail that came through the rain.
import { WELL_INSIDE } from '../world/stormFront.js';
import { LightningStrikes, STRIKE_REACH } from '../world/lightningStrikes.js';
import { jobById } from './deliveryJobs.js';

/** Metres through the rain that earn the storm pay. */
export const STORM_METRES = 250;
export const STORM_PAY = 1.5;

/** What a bolt does to the van, here and in the race against the wave. */
export function struck(game, x, z) {
  const { van } = game;
  game.weather.flash = 1;
  game.audio.crack();
  const away = Math.hypot(van.position.x - x, van.position.z - z);
  if (away < 26) game.chase.shake = Math.max(game.chase.shake, 1 - away / 40);
  if (game.mode !== 'van') return;
  if (away > STRIKE_REACH || !van.grounded) {
    if (away < 6) game.stunts.trick('Dodged lightning', 120, 0.12);
    return;
  }
  van.velocity.multiplyScalar(0.62);
  van.greased = 0.5;
  game.stunts.crash(9);
  game.ui.hud.toast('Struck! Steer round the glowing rings', 'warn');
}

export class StormDriving {
  constructor(game) {
    this.game = game;
    this.lightning = new LightningStrikes(game.scene, game.collision);
    this.reset();
  }

  reset() {
    this.lightning.clear();
    this.wait = 3;
    this.side = 1;
    this.within = false;
    this.spell = 0;
    this.looked = -999;
  }

  metres(id) {
    return this.game.journey.stormMetres[id] ?? 0;
  }

  earned(id) {
    return this.metres(id) >= STORM_METRES;
  }

  /** The line under the clock while it rains on the mail, or null. */
  get line() {
    const { journey, front, mode } = this.game;
    if (!front.covers(this.game.body.position)) return null;
    const task = journey.bag.find((b) => `deliver:${b.id}` === this.game.navigation.task?.id) ?? journey.bag[0];
    if (!task) return 'Mail driven through here pays +50%';
    if (this.earned(task.id)) return 'Storm pay earned: +50%';
    return mode === 'van' ? `Storm pay +50% in ${Math.max(10, Math.ceil((STORM_METRES - this.metres(task.id)) / 10) * 10)} m` : 'Drive the mail through: +50%';
  }

  update(dt) {
    const { game } = this;
    const { front, van, journey, mode } = game;
    this.lightning.update(dt, (x, z) => struck(game, x, z));
    const within = front.covers(game.body.position);
    // The introductions wait until a race or a lamp has had its say.
    if (within !== this.within && !game.storm.active && !game.lights.scene) this.cross(within);
    this.warn(within);
    this.watchLookBack(dt);
    this.spell = within ? this.spell + dt : 0;
    if (!within || mode !== 'van') return;
    for (const parcel of journey.bag) {
      if (parcel.stolen) continue;
      const before = this.metres(parcel.id);
      journey.stormMetres[parcel.id] = Math.min(STORM_METRES, before + Math.abs(van.speed) * dt);
      if (before < STORM_METRES && this.earned(parcel.id)) {
        game.audio.chime('discover');
        game.ui.hud.toast(`Storm pay earned: +50% for ${jobById(parcel.id).item.toLowerCase()}`, 'good');
      }
    }
    this.call(dt);
  }

  /** Said once, while there is still time to choose. */
  warn(within) {
    const { game } = this;
    const { x, z } = game.body.position;
    if (within || this.warned || game.journey.stormSeen || game.mode !== 'van' || game.busy || game.moments.active || game.gang.active || game.storm.active || game.front.power < 0.5 || game.front.depthAt(x, z) < -330) return;
    this.warned = true;
    game.ui.hud.toast('Storm front ahead! Mail driven through it pays 50% more, but the road is wet and lightning strikes', 'warn');
  }

  cross(within) {
    const { game } = this;
    this.within = within;
    if (within) {
      game.audio.thunder(0.8);
      this.wait = 2.5;
      if (game.journey.stormSeen) return;
      game.journey.stormSeen = true;
      return game.ui.hud.banner('Into the Storm Front', 'Wet road, lightning, no gulls, and half as much again for the mail. A lit lamp pushes it back.');
    }
    game.audio.chime('discover');
    if (game.mode !== 'van' || game.van.speed < 12) return;
    game.stunts.trick('Out of the storm', 60, 0.2);
    // Worth a look now and then, after a real spell in the rain.
    if (this.spell > 7 && game.time > this.looked + 150) this.lookBack = 3;
  }

  /** The look back waits a moment for all four wheels and an empty stage. */
  watchLookBack(dt) {
    const { game } = this;
    if (!(this.lookBack > 0)) return;
    this.lookBack -= dt;
    if (this.within || game.mode !== 'van' || game.gang.active || game.busy || game.moments.active || !game.van.onRoad || !game.van.grounded || game.van.speed < 12) return;
    this.lookBack = 0;
    this.looked = game.time;
    game.moments.outOfTheStorm();
  }

  /** A ring on the road ahead, on the side the van is on: leave it there and it will be hit. */
  call(dt) {
    const { game } = this;
    const { van, roads, front, collision } = game;
    this.wait -= dt;
    if (this.wait > 0 || van.speed < 9 || !van.onRoad || !van.grounded || game.gang.active || game.storm.active || game.lampRuns.run || game.moments.active || front.depthAt(van.position.x, van.position.z) < WELL_INSIDE) return;
    const near = roads.nearest(van.position.x, van.position.z);
    if (!near) return;
    const { road, index } = near;
    const here = road.points[index];
    const way = here.dx * Math.sin(van.yaw) + here.dz * Math.cos(van.yaw) >= 0 ? 1 : -1;
    const p = road.points[index + way * Math.round((van.speed * 1.55 + 5) / 4)];
    if (!p || !front.covers(p) || collision.ramps.some((r) => Math.hypot(r.x - p.x, r.z - p.z) < 13)) return;
    const lane = (van.position.x - here.x) * -here.dz + (van.position.z - here.z) * here.dx;
    const off = Math.max(-1.9, Math.min(1.9, Math.abs(lane) < 0.6 ? (this.side = -this.side) * 1.2 : lane));
    this.lightning.call(p.x - p.dz * off, p.z + p.dx * off);
    if (!this.ringTold) game.ui.hud.toast('Pink ring ahead: lightning lands there. Steer round it!', 'warn');
    this.ringTold = true;
    this.wait = 4.5 + Math.random() * 4;
  }
}
