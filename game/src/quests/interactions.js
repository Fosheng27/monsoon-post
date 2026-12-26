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
    const wanted = (...ids) => ids.includes(game.step?.id);
    const add = (distance, reach, label, run, person = null) => distance < reach && list.push({ rank: distance / reach, label, run, person });

    // Whoever the courier is looking at comes before the van standing behind.
    const faced = (s) => (s.x - p.x) * Math.sin(player.yaw) + (s.z - p.z) * Math.cos(player.yaw) > at(s.x, s.z) * 0.6 ? 0.3 : 1;
    // Somebody nearer than the van, and not yet spoken to on this stop, comes first of all.
    if (mode !== 'foot') this.greeted = null;
    const ahead = (s, region) => this.greeted !== region && at(s.x, s.z) < 3 && at(s.x, s.z) < at(van.position.x, van.position.z);
    if (mode === 'foot') {
      // What the card asks for always wins.
      add(wanted('van-door', 'to-van', 'chat') && at(van.position.x, van.position.z) < 5 ? 0 : at(van.position.x, van.position.z), 5, 'Drive the mail van', () => game.travel.enter('van'));
      add(at(boat.position.x, boat.position.z), 5.2, 'Take the mail boat', () => game.travel.enter('boat'));
      for (const region of Object.keys(ISLANDERS)) {
        const spot = world.spots[region];
        add(ahead(spot, region) ? -1 : wanted('at-person') && at(spot.x, spot.z) < 4.6 && game.navigation.goal?.x === spot.x ? 0 : at(spot.x, spot.z) < 4.6 ? at(spot.x, spot.z) * faced(spot) : 99, 4.6, game.post.arrivalsFor(region).length ? `Hand the parcel to ${ISLANDERS[region].name}` : `Talk to ${ISLANDERS[region].name}`, () => {
          this.greeted = region;
          game.post.talk(region);
        }, ISLANDERS[region].name);
      }
      for (const key of ['townWorkshop', 'harbourWorkshop']) add(at(world.spots[key].x, world.spots[key].z), 4.4, 'Visit the workshop', () => game.workshop.open());
      for (const t of game.lighthouses.towers) {
        const { spec } = t;
        if (!journey.lit.includes(spec.id)) add(wanted('at-door', 'to-door') && at(t.door.x, t.door.z) < 7 ? 0 : at(t.door.x, t.door.z), 5, `Relight ${spec.name}${spec.oil ? ` (${spec.oil} oil)` : ''}`, () => game.trials.begin(spec));
        else add(at(t.door.x, t.door.z), 3.6, 'Send yourself by lamplight', () => game.lights.lampPost(spec));
      }
      for (const d of world.docks) {
        add(Math.min(at(d.standX, d.standZ), at(d.headX, d.headZ)), 7, 'Take the mail boat', () => game.travel.callBoat(d));
      }
    } else {
      const parked = Math.abs(game.body.speed) < 6;
      // When the card says to get out here, E gets out, whoever else is standing about.
      // Right outside a customer's door nobody wants to climb out by mistake.
      const { goal } = game.navigation;
      const nearly = mode === 'van' && (goal?.kind === 'person' || goal?.kind === 'start' || goal?.dock) && at(goal.x, goal.z) < 34 && Math.abs(game.body.speed) > 0.6;
      const landing = mode !== 'boat' || !!game.travel.exitSpot(game.boat, 'boat');
      if (parked && !nearly && landing) add(game.step?.id === 'step-out' ? 0 : 0.99, 1, mode === 'van' ? 'Step out' : 'Step ashore', () => game.travel.leave());
      if (parked && goal?.dock && mode === 'van') add(at(goal.x, goal.z), 34, `Take the mail boat from ${goal.dock.name}`, () => game.travel.callBoat(goal.dock));
      if (mode === 'boat' && Math.abs(game.body.speed) < 9 && game.travel.mooring) add(0, 1, 'Moor and take the van', () => game.travel.moor());
      if (mode === 'van' && parked) {
        for (const key of ['townWorkshop', 'harbourWorkshop']) add(at(world.spots[key].x, world.spots[key].z), 14, 'Visit the workshop', () => game.workshop.open());
        for (const region of Object.keys(ISLANDERS)) {
          const spot = world.spots[region];
          const waiting = game.post.arrivalsFor(region).length || game.post.offersAt(region).length;
          if (waiting) add(at(spot.x, spot.z), 21, game.post.arrivalsFor(region).length ? `Deliver to ${ISLANDERS[region].name}` : `Ask ${ISLANDERS[region].name} for mail`, () => game.post.talk(region));
        }
      }
    }
    for (const option of [...game.surprises.options(), ...(wanted('stop-person', 'roll-up', 'at-person', 'to-person') ? [] : game.lampRuns.options()), ...game.storm.options(), ...game.sides.options()]) if (mode === 'foot' || Math.abs(game.body.speed) < 6) add(...option);
    return list.sort((a, b) => a.rank - b.rank);
  }

  update(input) {
    const { storm, lampRuns, sides } = this.game;
    this.near = sides.flying ? null : storm.active ? storm.offer : lampRuns.run?.count > 0 ? null : this.options()[0] ?? null;
    this.game.ui.hud.prompt(this.near?.label ?? null);
    if (this.near && input.hit('KeyE')) this.near.run();
  }
}
