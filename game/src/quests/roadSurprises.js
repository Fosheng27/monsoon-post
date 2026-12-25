// What can happen between two doorsteps: the parcel misbehaves, the hill comes down, the bridge goes under.
import { jobById } from './deliveryJobs.js';
import { LooseCrabs } from './surprises/looseCrabs.js';
import { FanBlade, HotCakes, LooseTrumpet } from './surprises/livelyCargo.js';
import { FloodingBridge } from './surprises/floodingBridge.js';
import { Landslide } from './surprises/landslide.js';
import { padUnder } from '../places/boostPads.js';

export class RoadSurprises {
  constructor(game) {
    this.game = game;
    this.crabs = new LooseCrabs(game);
    this.cakes = new HotCakes(game);
    this.blade = new FanBlade(game);
    this.trumpet = new LooseTrumpet(game);
    this.bridge = new FloodingBridge(game);
    this.slide = new Landslide(game);
    this.all = [this.crabs, this.cakes, this.blade, this.trumpet, this.bridge, this.slide];
  }

  /** Nothing new begins while something else has the road. */
  get clear() {
    const { game } = this;
    return game.mode === 'van' && game.journey.lesson.over && !game.gang.active && !game.storm.active && !game.lampRuns.run && !game.surprises.race.run && !this.crabs.on && !this.bridge.on && !this.slide.on;
  }

  carries(id) {
    return this.game.journey.bag.some((b) => b.id === id && !b.stolen);
  }

  /** The one line the task card shows while something is going on. */
  get step() {
    return this.all.find((s) => s.step)?.step ?? null;
  }

  reset() {
    for (const s of this.all) s.reset();
  }

  /** Extra coins and a kind word for how the parcel arrived, or null. */
  arrived(id) {
    return id === 'ricecakes' ? this.cakes.arrived() : id === 'crabs' ? this.crabs.arrived() : null;
  }

  /** What to say about a parcel at the counter. */
  warningFor(id) {
    return { ricecakes: 'Drive fast to keep them hot', crabs: 'They will not stay in the box', fanblade: 'It catches the wind: jumps fly much further' }[id] ?? jobById(id)?.warning ?? null;
  }

  update(dt) {
    const { game } = this;
    this.overPads(dt);
    for (const s of this.all) s.update(dt, this);
    game.van.pinch = this.crabs.on ? this.crabs.pull : 0;
  }

  overPads(dt) {
    const { game } = this;
    const { van, stunts } = game;
    if (game.mode !== 'van' || !van.grounded) return;
    const pad = padUnder(game.world.boostPads, van.position.x, van.position.z, van.velocity.x, van.velocity.z);
    for (const p of game.world.boostPads) if (p.cool > 0) p.cool -= dt;
    if (!pad || pad.cool > 0) return;
    pad.cool = 2.5;
    const pace = Math.hypot(van.velocity.x, van.velocity.z);
    const push = Math.max(pace, Math.min(36, pace + 11)) / (pace || 1);
    van.velocity.x *= push;
    van.velocity.z *= push;
    stunts.fill(0.3);
    game.audio.boost();
    stunts.trick('Zoom', 60, 0.05);
  }
}
