// The hill comes down across the road, and somebody has already leaned a ramp against it.
import * as THREE from '../../../vendor/three.module.min.js';
import { wrapAngle } from '../../core/mathTools.js';
import { materials } from '../../core/materials.js';
import { MeshBuilder } from '../../core/meshBuilder.js';
import { drawRamp, RAMP } from '../../places/ramps.js';

const HILLS = ['Rice Road', 'Fern Road', 'Cloud Climb', 'Kite Descent', 'Heron Road', 'Coast Road'];
/** Metres past the top of the ramp where the rocks lie. */
const ROCKS_AT = 10;
const AHEAD = [30, 38];
const FALL = 1.5;

export class Landslide {
  constructor(game) {
    this.game = game;
    this.on = false;
    this.group = new THREE.Group();
    this.group.visible = false;
    this.rocks = Array.from({ length: 13 }, (_, i) => {
      const b = new MeshBuilder();
      b.rock(i < 7 ? 0.85 : 0.45, i % 3 ? '#7c6a58' : '#8f7d68', { seed: i % 5, dark: 0.35 });
      const m = b.mesh(materials.solid);
      this.group.add(m);
      return m;
    });
    game.scene.add(this.group);
  }

  reset() {
    this.clear();
    this.wait = 6;
    this.done = new Set();
    this.next = 0;
  }

  get step() {
    return this.on && !this.passed ? { id: 'slide', text: this.stuck > 0 ? 'Back up with [S] and take the ramp, or squeeze past the side' : 'Landslide! Hit the ramp with [Shift]' } : null;
  }

  /** A straight bit of the route ahead with nothing built on it yet. */
  findPlace() {
    const { roads, navigation, collision, van } = this.game;
    const { route } = navigation;
    if (route.length < AHEAD[1] + 24) return null;
    for (let i = AHEAD[0]; i < AHEAD[1]; i++) {
      const [a, m, b] = [route[i - 7], route[i], route[i + 9]];
      const yaw = Math.atan2(m.x - route[i - 1].x, m.z - route[i - 1].z);
      if (Math.abs(wrapAngle(yaw - Math.atan2(m.x - a.x, m.z - a.z))) > 0.09 || Math.abs(wrapAngle(yaw - Math.atan2(b.x - m.x, b.z - m.z))) > 0.12) continue;
      const near = roads.nearestAnywhere(m.x, m.z);
      if (!HILLS.includes(near.road.id) || roads.deckHeight(m.x, m.z) !== null) continue;
      if (Math.hypot(m.x - van.position.x, m.z - van.position.z) < 90) continue;
      if (collision.ramps.some((r) => Math.hypot(r.x - m.x, r.z - m.z) < 48)) continue;
      if (Object.values(this.game.world.spots).some((s) => Math.hypot(s.x - m.x, s.z - m.z) < 95)) continue;
      return { x: near.p.x, z: near.p.z, yaw, road: near.road.id };
    }
    return null;
  }

  begin(place) {
    const { collision, field, audio, ui } = this.game;
    this.on = true;
    this.passed = false;
    this.time = 0;
    this.stuck = 0;
    this.place = place;
    const { x, z, yaw } = place;
    const [sin, cos] = [Math.sin(yaw), Math.cos(yaw)];
    const { HALF_WIDTH, RUN, HEIGHT } = RAMP;
    const [low, mid, high] = [-RUN, 0, RUN].map((d) => field.sample(x + sin * d, z + cos * d) + 0.04);
    const crest = Math.max(mid, (low + high) / 2) + HEIGHT;
    const b = new MeshBuilder();
    drawRamp(b, low, high, crest);
    this.ramp = b.mesh(materials.solid);
    this.ramp.position.set(x, 0, z);
    this.ramp.rotation.y = yaw;
    this.game.scene.add(this.ramp);
    this.decks = [[-1, low], [1, high]].map(([end, y]) => collision.addDeck(x + sin * end * RUN * 0.5, z + cos * end * RUN * 0.5, HALF_WIDTH, RUN / 2, yaw, (y + crest) / 2, ((y - crest) / 2) * end));
    this.entry = { x, z, sin, cos, halfWidth: HALF_WIDTH, crest, road: place.road, index: -99 };
    collision.ramps.push(this.entry);
    this.posts = [];
    this.group.visible = true;
    this.rocks.forEach((m, i) => {
      const lane = i < 7 ? (i - 3) * 1.25 : (i - 10) * 1.4;
      const along = ROCKS_AT + (i < 7 ? Math.sin(i * 5) * 0.4 : i % 2 ? -1 : 1.1);
      const px = x + sin * along - cos * lane;
      const pz = z + cos * along + sin * lane;
      m.userData.rest = new THREE.Vector3(px, field.sample(px, pz) + (i < 7 ? 0.35 : 0.2), pz);
      m.userData.from = new THREE.Vector3(px - cos * (13 + i), field.sample(px - cos * 13, pz + sin * 13) + 12 + (i % 4) * 2, pz + sin * (13 + i));
      m.userData.late = (i % 5) * 0.11;
      if (i < 7) this.posts.push(collision.addPost(px, pz, 0.72, -50, field.sample(px, pz) + 0.75));
    });
    audio.thunder(0.8);
    audio.burst(180, 1.8, 0.6);
    ui.hud.banner('Landslide!', 'Someone left a ramp. Hit it fast!');
  }

  clear() {
    if (!this.on) return;
    const { collision, scene } = this.game;
    this.on = false;
    this.group.visible = false;
    scene.remove(this.ramp);
    this.ramp.geometry.dispose();
    collision.ramps.splice(collision.ramps.indexOf(this.entry), 1);
    for (const d of this.decks) collision.remove(collision.decks, d);
    for (const p of this.posts) collision.remove(collision.solids, p);
  }

  update(dt, road) {
    const { game } = this;
    const { van } = game;
    if (!this.on) {
      this.wait -= dt;
      if (this.wait > 0 || !road.clear || game.navigation.task?.kind !== 'deliver' || van.speed < 13 || !van.onRoad) return;
      this.wait = 1.5;
      // Once for each parcel, and only for the longer trips.
      const id = game.navigation.task.id;
      const { length } = game.journey.delivered;
      if (this.done.has(id) || length < 1 || length < (this.next ?? 0) || road.carries('crabs') || road.carries('fanblade')) return;
      const place = this.findPlace();
      if (!place) return;
      this.done.add(id);
      this.next = length + 3;
      this.begin(place);
      return;
    }
    this.time += dt;
    for (const m of this.rocks) {
      const t = Math.min(1, Math.max(0, (this.time - m.userData.late) / (FALL - 0.4)));
      m.position.lerpVectors(m.userData.from, m.userData.rest, t);
      m.position.y += Math.abs(Math.sin(t * Math.PI * 2.5)) * (1 - t) * 3;
      if (t < 1) m.rotation.set(this.time * 6, this.time * 4, 0);
    }
    const p = this.place;
    const [dx, dz] = [van.position.x - p.x, van.position.z - p.z];
    const along = dx * Math.sin(p.yaw) + dz * Math.cos(p.yaw);
    const far = Math.hypot(dx, dz);
    if (!this.passed && along > ROCKS_AT + 2.5 && far < 60) {
      this.passed = true;
      const over = !van.grounded || van.leapt;
      if (over) {
        game.stunts.trick('Over the landslide', 300, 0.35);
        game.rewards.add(50, 'landslide');
        game.audio.star(1);
      } else game.ui.hud.toast('Squeezed past', 'good');
    }
    // Nobody stays stuck behind a few rocks: after some shoving they roll away.
    if (!this.passed && far < 16 && along < ROCKS_AT && van.speed < 3) this.stuck += dt;
    if (this.stuck > 7 && this.posts.length) {
      for (const q of this.posts) game.collision.remove(game.collision.solids, q);
      this.posts = [];
      this.group.visible = false;
      game.dust.land(this.rocks[3].position);
      game.audio.thud(8);
      game.ui.hud.toast('The rocks give way. On you go', 'good');
    }
    if ((this.passed && far > 75) || far > 260 || this.time > 80) {
      this.clear();
      this.wait = 25;
    }
  }
}
