// What to do next and how to get there: the task list, the next leg of the way, and the road or sea route to it.
import { GuideLine } from '../world/guideLine.js';
import { LIGHTHOUSES, regionAt, regionById } from '../world/regions.js';
import { ISLANDERS, JOBS, TRAITS, jobById } from './deliveryJobs.js';
import { bagSize, openToRelight } from './journey.js';

/** Farther than this and a courier takes the van. */
const LONG_WALK = 85;
const VAN_IN_REACH = 130;
const SADDLE = { x: 100, z: -262 };

export class Navigation {
  constructor(game) {
    this.game = game;
    this.route = [];
    this.goal = null;
    this.timer = 0;
    this.guide = new GuideLine(game);
  }

  /** Every open task, most useful first. */
  tasks() {
    const { journey, world, waypoint } = this.game;
    const list = [];
    if (waypoint) list.push({ id: 'waypoint', kind: 'waypoint', title: 'Your marker', who: 'your marker', detail: 'Set on the map', x: waypoint.x, z: waypoint.z });
    for (const parcel of journey.bag) {
      const job = jobById(parcel.id);
      const spot = world.spots[job.to];
      const left = job.trait === 'fresh' ? Math.max(0, job.limit - parcel.age) : null;
      list.push({
        id: `deliver:${job.id}`, kind: 'deliver', title: `Deliver: ${job.item}`, who: ISLANDERS[job.to].name, detail: `${ISLANDERS[job.to].name} at ${regionById(job.to).name}`,
        x: spot.x, z: spot.z, trait: job.trait && TRAITS[job.trait], worth: parcel.worth, left,
      });
    }
    for (const l of LIGHTHOUSES) {
      if (journey.lit.includes(l.id) || !openToRelight(journey, l) || journey.oil < l.oil) continue;
      if (l.last) {
        list.push({ id: `light:${l.id}`, kind: 'finale', title: 'Carry the last flame', who: 'Old Tallow Light', detail: 'Race the monsoon to the breakwater', ...this.game.storm.spot });
        continue;
      }
      const door = this.game.lighthouses.byId(l.id).door;
      list.push({ id: `light:${l.id}`, kind: 'light', title: `Relight ${l.name}`, who: l.name, detail: `${l.oil ? `${l.oil} lamp oil` : 'The last light'}, ${l.reach === 'climb' ? 'then a 600 m climb on foot' : `by ${l.reach}`}`, x: door.x, z: door.z, byBoat: l.reach.includes('boat'), climb: l.reach === 'climb' });
    }
    list.push(...this.game.lampRuns.tasks(), ...this.game.sides.tasks());
    const counters = [...new Set(JOBS.filter((j) => !journey.delivered.includes(j.id) && !journey.bag.some((b) => b.id === j.id)).map((j) => j.from))];
    for (const region of counters) {
      const spot = world.spots[region];
      list.push({ id: `pickup:${region}`, kind: 'pickup', title: `Collect mail in ${regionById(region).name}`, who: ISLANDERS[region].name, detail: `Ask ${ISLANDERS[region].name}`, x: spot.x, z: spot.z });
    }
    return list;
  }

  current() {
    const { journey, body } = this.game;
    const tasks = this.tasks();
    const tracked = tasks.find((t) => t.id === journey.tracked);
    if (tracked) return tracked;
    const reach = (t) => Math.hypot(t.x - body.position.x, t.z - body.position.z) + { waypoint: -9e5, deliver: -6e5, light: -3e5, pickup: 0, run: 9e5, side: 5e5, finale: -5e5 }[t.kind] + (t.byBoat ? 1400 : 0) + (t.climb ? 2000 : 0);
    return tasks.sort((a, b) => reach(a) - reach(b))[0] ?? null;
  }

  /** With several parcels aboard, the nearest doorstep by road comes first. */
  nearestDelivery() {
    const { roads, body, journey } = this.game;
    const far = (t) => roads.findRoute(body.position, t).length;
    const list = this.tasks().filter((t) => t.kind === 'deliver').map((t) => [far(t), t.id]);
    journey.tracked = list.sort((a, b) => a[0] - b[0])[0]?.[1] ?? journey.tracked;
    this.timer = 0;
  }

  /** Driving right past somebody whose parcel is on the roof: say so, once. */
  watchDoorsteps() {
    const { journey, body, mode, gang, world, ui } = this.game;
    if (mode !== 'van' || gang.active || journey.bag.length < 2) return;
    for (const parcel of journey.bag) {
      const { to } = jobById(parcel.id);
      if (parcel.passed || journey.tracked === `deliver:${parcel.id}` || Math.hypot(world.spots[to].x - body.position.x, world.spots[to].z - body.position.z) > 90) continue;
      parcel.passed = true;
      journey.tracked = `deliver:${parcel.id}`;
      this.timer = 0;
      ui.hud.toast(`${ISLANDERS[to].name} is right here, and you have their parcel!`, 'good');
    }
  }

  cycle() {
    const { bag } = this.game.journey;
    const full = bag.length >= bagSize(this.game.journey);
    const tasks = this.tasks().filter((t) => !full || t.kind !== 'pickup');
    if (!tasks.length) return;
    const now = this.current();
    // With several parcels aboard it goes from one to the next; everything else is on the chart.
    const parcels = tasks.filter((t) => t.kind === 'deliver');
    const round = parcels.length > 1 ? parcels : tasks;
    const next = round[(round.findIndex((t) => t.id === now?.id) + 1) % round.length];
    if (round === parcels) this.game.ui.hud.toast(`Now: ${next.title.replace('Deliver: ', '')} to ${next.who}`, 'good');
    this.game.journey.tracked = next.id;
    this.timer = 0;
    this.game.audio.chime('tick');
  }

  /** The next place to head for: the van, the pier, the boat, or at last the task itself. */
  legFor(task) {
    const { game } = this;
    const { docks } = game.world;
    const from = game.body.position;
    const near = (o) => Math.hypot(o.x - from.x, o.z - from.z);
    const toTask = (d) => Math.hypot(d.x - task.x, d.z - task.z);
    const there = { x: task.x, z: task.z, kind: { light: 'door', waypoint: 'point', run: 'start', side: 'start', finale: 'start' }[task.kind] ?? 'person', name: task.who, id: task.id };
    if (game.mode === 'boat') {
      if (task.offshore) return { ...there, water: true };
      // The pier next to the task, or else a pier on the road, near both the boat and the task.
      let dock = docks.reduce((a, b) => (toTask(b) < toTask(a) ? b : a));
      if (toTask(dock) > 260) dock = docks.filter((d) => d.byRoad).reduce((a, b) => (near(b) + toTask(b) < near(a) + toTask(a) ? b : a));
      const tower = task.kind === 'light' && toTask(dock) < 260 && game.lighthouses.byId(task.id.slice(6));
      // The label hangs on the lamp itself until the jetty is close, so it can never seem to mean another tower.
      const mark = tower && near(dock) > 130 ? { x: tower.spec.x, z: tower.spec.z, top: tower.lampY + 6, name: tower.spec.name } : null;
      return { x: dock.x, z: dock.z, water: true, kind: 'dock', name: dock.name, mark };
    }
    const direct = near(task);
    const walking = game.mode === 'foot';
    let leg = there;
    if (task.climb) {
      if (!walking) {
        const { p } = game.roads.nearestAnywhere(SADDLE.x, SADDLE.z);
        return { x: p.x, z: p.z, kind: 'saddle', name: 'Kite Saddle' };
      }
      if (near(SADDLE) < 150 || direct < 190) return there;
    }
    const roadGap = game.roads.nearestAnywhere(from.x, from.z).distance;
    const cutOff = roadGap > 240;
    if (task.offshore) {
      const dock = docks.reduce((a, b) => (toTask(b) < toTask(a) ? b : a));
      const parked = this.parkingFor(dock);
      if (!walking) return parked;
      if (near(game.boat.position) < 60) return { x: game.boat.position.x, z: game.boat.position.z, kind: 'boat', name: 'Mail boat' };
      if (near({ x: dock.standX, z: dock.standZ }) < 260) return { x: dock.standX, z: dock.standZ, kind: 'dock', name: dock.name };
      return parked;
    }
    if ((task.byBoat || cutOff) && direct > 170) {
      const reachable = docks.filter((d) => (cutOff ? Math.hypot(d.standX - from.x, d.standZ - from.z) < 420 : d.byRoad));
      if (reachable.length) {
        const cost = (d) => Math.hypot(d.standX - from.x, d.standZ - from.z) + toTask(d) * 0.6;
        const dock = reachable.reduce((a, b) => (cost(b) < cost(a) ? b : a));
        leg = walking ? { ...(dock.byRoad && Math.hypot(dock.headX - from.x, dock.headZ - from.z) < Math.hypot(dock.standX - from.x, dock.standZ - from.z) ? { x: dock.headX, z: dock.headZ } : { x: dock.standX, z: dock.standZ }), kind: 'dock', name: dock.name } : this.parkingFor(dock);
        const boat = game.boat.position;
        if (walking && Math.hypot(boat.x - dock.x, boat.z - dock.z) < 30 && near(leg) < LONG_WALK && near(boat) < near(leg)) return { x: boat.x, z: boat.z, kind: 'boat', name: 'Mail boat' };
      }
    }
    // Landed on a beach instead of the jetty: the boat right there will do.
    if (walking && cutOff && leg.kind === 'dock' && near(game.boat.position) < Math.min(90, near(leg))) return { x: game.boat.position.x, z: game.boat.position.z, kind: 'boat', name: 'Mail boat' };
    // From where the van has to stop to the end of the pier is always a walk, never a reason to get back in.
    const stroll = leg.kind === 'dock' ? game.roads.nearestAnywhere(leg.x, leg.z).distance + 45 : 0;
    if (!walking || cutOff || near(leg) < Math.max(LONG_WALK, stroll)) return leg;
    const van = game.van.position;
    if (near(van) < Math.min(VAN_IN_REACH, near(leg))) return { x: van.x, z: van.z, kind: 'van', name: 'Mail van' };
    return roadGap <= 190 ? { ...leg, callVan: true } : leg;
  }

  /** The van stops where the road comes closest; the boat is brought from there. */
  parkingFor(dock) {
    const { p } = this.game.roads.nearestAnywhere(dock.headX, dock.headZ);
    return { x: p.x, z: p.z, kind: 'dock', name: dock.name, dock };
  }

  /** Keep the marker on things that move, and hang it at a sensible height. */
  follow(goal) {
    const { game } = this;
    const p = game.body.position;
    if (goal.kind === 'van' || goal.kind === 'boat') Object.assign(goal, { x: game[goal.kind].position.x, z: game[goal.kind].position.z });
    goal.distance = Math.hypot(goal.x - p.x, goal.z - p.z);
    goal.label = goal.mark?.name ?? goal.name;
    const ground = Math.max(game.collision.groundAt(goal.x, goal.z), 0);
    if (goal.kind === 'door' && goal.distance > 60) goal.top = game.lighthouses.byId(goal.id.slice(6)).lampY + 6;
    else goal.top = ground + ({ person: 2.7, van: 3.2, boat: 3.9, door: 4 }[goal.kind] ?? 3.2);
  }

  update(dt) {
    this.timer -= dt;
    const led = this.game.sides.flying ? this.game.sides.spout : this.game.storm.active ? this.game.storm : this.game.gang.chasing ? this.game.gang : this.game.lampRuns.run ? this.game.lampRuns : null;
    if (led) {
      const { distance, ...lead } = led.chaseTask();
      Object.assign(this, lead);
      this.goal.label = this.goal.name;
      this.goal.distance = this.distance = distance ?? Math.hypot(this.goal.x - this.game.body.position.x, this.goal.z - this.game.body.position.z);
      this.timer = 0;
      return this.guide.update(this.game.lights.scene || this.game.moments.busy || this.game.trials.active || this.game.ui.album.isOpen ? null : this.goal, this.route, this.game.routes.color);
    }
    this.watchDoorsteps();
    if (this.timer <= 0) {
      this.timer = this.game.mode === 'boat' ? 1.5 : 0.7;
      this.task = this.current();
      this.plan();
    }
    if (this.goal) this.follow(this.goal);
    this.guide.update(this.game.lights.scene || this.game.moments.busy || this.game.trials.active || this.game.ui.album.isOpen ? null : this.goal, this.route, this.game.routes.color);
  }

  plan() {
    const { game, task } = this;
    this.route = [];
    this.goal = task ? this.legFor(task) : null;
    if (!this.goal) return;
    const from = game.body.position;
    const crow = Math.hypot(this.goal.x - from.x, this.goal.z - from.z);
    const end = { x: this.goal.x, z: this.goal.z };
    if (this.goal.water) this.route = crow < 60 ? [{ x: from.x, z: from.z }, end] : game.world.seaLanes.findRoute(from, this.goal);
    // On an islet the only road is across the sea: walk straight at it.
    else if (crow < 45 || (game.mode === 'foot' && game.roads.nearestAnywhere(from.x, from.z).distance > 120)) this.route = [{ x: from.x, z: from.z }, end];
    else this.route = [{ x: from.x, z: from.z }, ...(game.routes.ahead(task, from) ?? game.roads.findRoute(from, this.goal, game.mode === 'foot')), end];
    this.distance = 0;
    for (let i = 1; i < this.route.length; i++) this.distance += Math.hypot(this.route[i].x - this.route[i - 1].x, this.route[i].z - this.route[i - 1].z);
  }

  setWaypoint(at) {
    const { game } = this;
    game.waypoint = at;
    game.journey.tracked = at ? 'waypoint' : null;
    this.timer = 0;
  }

  /** The name of the country you have just driven into. */
  greetRegion() {
    const { game } = this;
    const { x, z } = game.body.position;
    const region = regionAt(x, z);
    if (!region || region.id === this.lastRegion) return;
    if (this.lastRegion && !game.busy && !game.storm.active) game.ui.hud.banner(region.name, region.kind);
    this.lastRegion = region.id;
  }
}
