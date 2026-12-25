// Everything the E key can do, and which one it means right now.
import { ISLANDERS } from './deliveryJobs.js';

export class Interactions {
  constructor(game) {
    this.game = game;
    this.near = null;
  }

  options() {
    const { game } = this;
    const { world, mode, player, van, boat, journey } = game;
    const p = game.body.position;
    const at = (x, z) => Math.hypot(x - p.x, z - p.z);
    const list = [];
    const add = (distance, reach, label, run) => distance < reach && list.push({ rank: distance / reach, label, run });

    if (mode === 'foot') {
      add(at(van.position.x, van.position.z), 5, 'Drive the mail van', () => game.travel.enter('van'));
      add(at(boat.position.x, boat.position.z), 5.2, 'Take the mail boat', () => game.travel.enter('boat'));
      for (const region of Object.keys(ISLANDERS)) {
        const spot = world.spots[region];
        add(at(spot.x, spot.z), 4.6, game.post.arrivalsFor(region).length ? `Hand the parcel to ${ISLANDERS[region].name}` : `Talk to ${ISLANDERS[region].name}`, () => game.post.talk(region));
      }
      for (const key of ['townWorkshop', 'harbourWorkshop']) add(at(world.spots[key].x, world.spots[key].z), 4.4, 'Visit the workshop', () => game.workshop.open());
      for (const t of game.lighthouses.towers) {
        const { spec } = t;
        if (!journey.lit.includes(spec.id)) add(at(t.door.x, t.door.z), 5, `Relight ${spec.name}${spec.oil ? ` (${spec.oil} oil)` : ''}`, () => game.lights.relight(spec));
        else add(at(t.door.x, t.door.z), 3.6, 'Send yourself by lamplight', () => game.lampPost(spec));
      }
      for (const d of world.docks) {
        if (Math.hypot(boat.position.x - d.x, boat.position.z - d.z) > 30) add(Math.min(at(d.standX, d.standZ), at(d.headX, d.headZ)), 7, 'Ring for the mail boat', () => game.travel.callBoat(d));
      }
    } else {
      const parked = Math.abs(game.body.speed) < 6;
      // When the card says to get out here, E gets out, whoever else is standing about.
      if (parked) add(game.step?.id === 'step-out' ? 0 : 0.99, 1, mode === 'van' ? 'Step out' : 'Step ashore', () => game.travel.leave());
      if (mode === 'van' && parked) {
        for (const key of ['townWorkshop', 'harbourWorkshop']) add(at(world.spots[key].x, world.spots[key].z), 12, 'Visit the workshop', () => game.workshop.open());
        for (const region of Object.keys(ISLANDERS)) {
          const spot = world.spots[region];
          const waiting = game.post.arrivalsFor(region).length || game.post.offersAt(region).length;
          if (waiting) add(at(spot.x, spot.z), 13, game.post.arrivalsFor(region).length ? `Deliver to ${ISLANDERS[region].name}` : `Ask ${ISLANDERS[region].name} for mail`, () => game.post.talk(region));
        }
      }
    }
    for (const option of [...game.surprises.options(), ...game.lampRuns.options(), ...game.storm.options()]) if (mode === 'foot' || Math.abs(game.body.speed) < 6) add(...option);
    return list.sort((a, b) => a.rank - b.rank);
  }

  update(input) {
    this.near = this.game.storm.active ? null : this.options()[0] ?? null;
    this.game.ui.hud.prompt(this.near?.label ?? null);
    if (this.near && input.hit('KeyE')) this.near.run();
  }
}
