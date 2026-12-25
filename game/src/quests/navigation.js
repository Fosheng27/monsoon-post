// What to do next and how to get there: the task list, the road route, and the arrows painted ahead of you.
import * as THREE from '../../vendor/three.module.min.js';
import { clamp } from '../core/mathTools.js';
import { LIGHTHOUSES, regionById } from '../world/regions.js';
import { ISLANDERS, JOBS, TRAITS, jobById } from './deliveryJobs.js';
import { openToRelight } from './journey.js';

const ARROWS = 16;

export class Navigation {
  constructor(game) {
    this.game = game;
    this.route = [];
    this.goal = null;
    this.timer = 0;
    this.arrows = this.buildArrows();
    this.pillar = this.buildPillar();
    game.scene.add(this.arrows, this.pillar);
  }

  buildArrows() {
    const s = new THREE.Shape();
    s.moveTo(-1.15, -0.9).lineTo(0, 0.35).lineTo(1.15, -0.9).lineTo(1.15, -0.1).lineTo(0, 1.2).lineTo(-1.15, -0.1);
    const g = new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2).rotateY(Math.PI);
    const mesh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: '#4ff0dc', transparent: true, opacity: 0.85, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -6 }), ARROWS);
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    return mesh;
  }

  buildPillar() {
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: 'varying float vUp; void main() { vUp = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'varying float vUp; void main() { gl_FragColor = vec4(vec3(0.25, 0.95, 0.85) * pow(1.0 - vUp, 2.0) * 0.5, 1.0); }',
    });
    return new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.3, 70, 16, 1, true).translate(0, 35, 0), material);
  }

  /** Every open task, most useful first. */
  tasks() {
    const { journey, world, waypoint } = this.game;
    const list = [];
    if (waypoint) list.push({ id: 'waypoint', kind: 'waypoint', title: 'Your marker', detail: 'Set on the map', x: waypoint.x, z: waypoint.z });
    for (const parcel of journey.bag) {
      const job = jobById(parcel.id);
      const spot = world.spots[job.to];
      const left = job.trait === 'fresh' ? Math.max(0, job.limit - parcel.age) : null;
      list.push({
        id: `deliver:${job.id}`, kind: 'deliver', title: `Deliver: ${job.item}`, detail: `${ISLANDERS[job.to].name} at ${regionById(job.to).name}`,
        x: spot.x, z: spot.z, trait: job.trait && TRAITS[job.trait], worth: parcel.worth, left,
      });
    }
    for (const l of LIGHTHOUSES) {
      if (journey.lit.includes(l.id) || !openToRelight(journey, l) || journey.oil < l.oil) continue;
      const door = this.game.lighthouses.byId(l.id).door;
      list.push({ id: `light:${l.id}`, kind: 'light', title: `Relight ${l.name}`, detail: `${l.oil ? `${l.oil} lamp oil` : 'The last light'}, by ${l.reach}`, x: door.x, z: door.z, byBoat: l.reach.includes('boat'), climb: l.reach === 'climb' });
    }
    const counters = [...new Set(JOBS.filter((j) => !journey.delivered.includes(j.id) && !journey.bag.some((b) => b.id === j.id)).map((j) => j.from))];
    for (const region of counters) {
      const spot = world.spots[region];
      list.push({ id: `pickup:${region}`, kind: 'pickup', title: `Collect mail in ${regionById(region).name}`, detail: `Ask ${ISLANDERS[region].name}`, x: spot.x, z: spot.z });
    }
    return list;
  }

  current() {
    const { journey, body } = this.game;
    const tasks = this.tasks();
    const tracked = tasks.find((t) => t.id === journey.tracked);
    if (tracked) return tracked;
    const reach = (t) => Math.hypot(t.x - body.position.x, t.z - body.position.z) + { waypoint: -9e5, deliver: -6e5, light: -3e5, pickup: 0 }[t.kind] + (t.byBoat ? 500 : 0);
    return tasks.sort((a, b) => reach(a) - reach(b))[0] ?? null;
  }

  cycle() {
    const tasks = this.tasks();
    if (!tasks.length) return;
    const now = this.current();
    const next = tasks[(tasks.findIndex((t) => t.id === now?.id) + 1) % tasks.length];
    this.game.journey.tracked = next.id;
    this.timer = 0;
    this.game.audio.chime('tick');
  }

  /** The next place to head for: the task itself, or the pier when the sea is in the way. */
  legFor(task) {
    const { game } = this;
    const { docks } = game.world;
    const from = game.body.position;
    const to = (d) => Math.hypot(d.x - task.x, d.z - task.z);
    if (game.mode === 'boat') {
      const dock = docks.reduce((a, b) => (to(b) < to(a) ? b : a));
      return to(dock) < 260 ? { x: dock.x, z: dock.z, water: true, hint: dock.name } : { x: task.x, z: task.z, water: true };
    }
    const direct = Math.hypot(from.x - task.x, from.z - task.z);
    if (task.climb && game.mode === 'van') {
      const { p } = game.roads.nearestAnywhere(100, -262);
      return { x: p.x, z: p.z, hint: 'Park at Kite Saddle and climb the Cloud Stair' };
    }
    const cutOff = game.roads.nearestAnywhere(from.x, from.z).distance > 240;
    if ((task.byBoat && direct > 170) || (cutOff && direct > 170)) {
      const reachable = docks.filter((d) => (cutOff ? Math.hypot(d.standX - from.x, d.standZ - from.z) < 420 : d.byRoad));
      if (reachable.length) {
        const cost = (d) => Math.hypot(d.standX - from.x, d.standZ - from.z) + to(d) * 0.6;
        const dock = reachable.reduce((a, b) => (cost(b) < cost(a) ? b : a));
        return { x: dock.standX, z: dock.standZ, hint: `Take the boat from ${dock.name}` };
      }
    }
    return { x: task.x, z: task.z };
  }

  update(dt, time) {
    this.timer -= dt;
    if (this.timer <= 0) {
      this.timer = this.game.mode === 'boat' ? 1.5 : 0.7;
      this.task = this.current();
      this.plan();
    }
    this.drawArrows(time);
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
    else if (crow < 45) this.route = [{ x: from.x, z: from.z }, end];
    else this.route = [{ x: from.x, z: from.z }, ...game.roads.findRoute(from, this.goal, game.mode === 'foot'), end];
    this.distance = 0;
    for (let i = 1; i < this.route.length; i++) this.distance += Math.hypot(this.route[i].x - this.route[i - 1].x, this.route[i].z - this.route[i - 1].z);
  }

  drawArrows(time) {
    const show = this.goal && !this.goal.water && this.route.length > 2;
    this.arrows.visible = !!show;
    this.pillar.visible = !!this.goal;
    if (this.goal) {
      const y = this.game.collision.groundAt(this.goal.x, this.goal.z);
      this.pillar.position.set(this.goal.x, Math.max(y, 0), this.goal.z);
      const d = Math.hypot(this.goal.x - this.game.body.position.x, this.goal.z - this.game.body.position.z);
      this.pillar.scale.setScalar(clamp(d / 160, 0.3, 3));
      this.pillar.visible = d > 9;
    }
    if (!show) return;
    const p = this.game.body.position;
    let nearest = 1;
    let best = Infinity;
    for (let i = 1; i < Math.min(this.route.length, 60); i++) {
      const d = Math.hypot(this.route[i].x - p.x, this.route[i].z - p.z);
      if (d < best) {
        best = d;
        nearest = i;
      }
    }
    const m = new THREE.Matrix4();
    const up = new THREE.Vector3();
    const ahead = new THREE.Vector3();
    const right = new THREE.Vector3();
    const slide = Math.floor(time * 3.4) % 3;
    for (let k = 0; k < ARROWS; k++) {
      const i = nearest + 3 + k * 2;
      const [a, b] = [this.route[i], this.route[i + 1]];
      if (!a || !b || i >= this.route.length - 2) {
        m.makeScale(0, 0, 0);
      } else {
        const deck = this.game.roads.deckHeight(a.x, a.z);
        if (deck === null) this.game.field.normalInto(up, a.x, a.z, 3);
        else up.set(0, 1, 0);
        ahead.set(b.x - a.x, 0, b.z - a.z).normalize();
        right.crossVectors(up, ahead).normalize();
        ahead.crossVectors(right, up);
        const size = k % 3 === slide ? 1.15 : 0.85;
        m.makeBasis(right.multiplyScalar(size), up, ahead.multiplyScalar(size));
        m.setPosition(a.x, (deck ?? this.game.field.sample(a.x, a.z)) + 0.2, a.z);
      }
      this.arrows.setMatrixAt(k, m);
    }
    this.arrows.instanceMatrix.needsUpdate = true;
  }
}
