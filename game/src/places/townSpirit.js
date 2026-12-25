// How a place shows it is glad of you: bunting and a banner, then stalls and flowers, and a street of lanterns once its lamp burns.
import * as THREE from '../../vendor/three.module.min.js';
import { materials } from '../core/materials.js';
import { MeshBuilder } from '../core/meshBuilder.js';
import { jobById } from '../quests/deliveryJobs.js';
import { REGIONS } from '../world/regions.js';
import { lanternString } from './houseKit.js';

export const COURIER_NAME = 'Pip';
/** Whose light belongs to whose coast. */
export const LAMP_REGION = { tallow: 'town', cloudhook: 'pass', reedwick: 'mangroves', brasshand: 'harbour', gulltooth: 'beach', farewell: 'jungle', stormwatch: 'terraces' };
const LAMP_OF = Object.fromEntries(Object.entries(LAMP_REGION).map(([lamp, region]) => [region, lamp]));
const WELCOMES = {
  town: 'Semaya loves', terraces: 'Rice for', jungle: 'The Hush whispers', pass: 'Fly high,', mangroves: 'Hm. Thanks,', beach: 'Ahoy,', harbour: 'Big up',
};
const FLAGS = ['#e4573d', '#ffd45e', '#2b8f8a', '#fff6e4', '#b8437c'];
const HEIGHT = 5.6;

function bunting(b, from, to, seed) {
  const n = 11;
  let last = from;
  for (let i = 1; i <= n; i++) {
    const t = i / n;
    const p = from.map((v, k) => v + (to[k] - v) * t);
    p[1] -= Math.sin(t * Math.PI) * 0.8;
    b.beam(last, p, 0.02, '#7a5538', { sides: 3 });
    if (i < n) b.cone(0.24, 0.55, FLAGS[(i + seed) % 5], { x: p[0], y: p[1] - 0.5, z: p[2], rx: Math.PI, ry: Math.atan2(to[0] - from[0], to[2] - from[2]) + Math.PI / 2, sides: 4, sx: 0.9, sz: 0.12, dark: 0, glow: 0.35 });
    last = p;
  }
}

export class TownSpirit {
  constructor(world) {
    this.world = world;
    this.places = Object.fromEntries(REGIONS.map((r) => [r.id, this.survey(r)]));
  }

  /** Mark out pairs of poles along the street, before the plants move in. */
  survey(region) {
    const { roads, collision, spots, field } = this.world;
    const spot = spots[region.id];
    const { road, index } = roads.nearestAnywhere(spot.x, spot.z);
    const pairs = [];
    const span = road.points.length - 1;
    for (let k = -28; k <= 28; k += 3) {
      // Past the end of a road the street simply stops; short ones grow the other way.
      const i = index + k;
      if (i < 2 || i > span - 2) continue;
      const p = road.points[i];
      if (p.bridge) continue;
      const off = road.halfWidth + 1.1;
      const ends = [-1, 1].map((s) => ({ x: p.x - p.dz * off * s, z: p.z + p.dx * off * s }));
      if (ends.some((e) => collision.resolve({ x: e.x, y: field.sample(e.x, e.z), z: e.z }, 0.5) || Math.abs(field.sample(e.x, e.z) - p.y) > 1.8)) continue;
      ends.forEach((e) => collision.keepClear(e.x, e.z, 1.1));
      pairs.push({ ends, near: Math.abs(k), turn: Math.atan2(p.dx, p.dz), y: p.y });
    }
    pairs.sort((a, b) => a.near - b.near);
    const stalls = [];
    for (const q of pairs.slice(1)) for (const [n, e] of q.ends.entries()) {
      const s = n ? 1 : -1;
      const at = { x: e.x - Math.cos(q.turn) * 1.7 * s, z: e.z + Math.sin(q.turn) * 1.7 * s, turn: q.turn + (n ? Math.PI / 2 : -Math.PI / 2) };
      if (stalls.length > 3 || Math.hypot(at.x - spot.x, at.z - spot.z) < 6 || !collision.isClear(at.x, at.z, 0) || collision.resolve({ x: at.x, y: field.sample(at.x, at.z), z: at.z }, 1.7) || Math.abs(field.sample(at.x, at.z) - q.y) > 1.2) continue;
      collision.keepClear(at.x, at.z, 2.4);
      stalls.push(at);
    }
    return { region, spot, pairs, stalls, level: 0, meshes: [] };
  }

  /** 1: a parcel arrived. 2: two pieces of post came or went. 3: the lamp of this coast burns. */
  levelOf(id, journey) {
    const brought = journey.delivered.filter((j) => jobById(j).to === id).length;
    const touched = journey.delivered.filter((j) => jobById(j).from === id).length + brought;
    return [brought > 0, touched > 1, journey.lit.includes(LAMP_OF[id])];
  }

  refresh(journey) {
    for (const [id, place] of Object.entries(this.places)) {
      const parts = this.levelOf(id, journey);
      place.level = parts.filter(Boolean).length;
      parts.forEach((on, i) => {
        if (on && !place.meshes[i]) place.meshes[i] = this.build(place, i);
        if (place.meshes[i]) place.meshes[i].visible = on;
      });
    }
  }

  build(place, part) {
    const group = new THREE.Group();
    const b = new MeshBuilder();
    if (part === 0) this.drawBunting(b, place, group);
    else if (part === 1) this.drawStalls(b, place);
    else this.drawLanterns(b, place);
    const mesh = b.mesh(materials.solid);
    mesh.receiveShadow = false;
    group.add(mesh);
    this.world.scene.add(group);
    this.world.farHidden.push({ mesh, centre: new THREE.Vector3(place.spot.x, place.pairs[0]?.y ?? 0, place.spot.z), distance: 420 });
    return group;
  }

  poles(b, { ends }, color) {
    return ends.map((e) => {
      const y = this.world.field.sample(e.x, e.z);
      b.beam([e.x, y - 0.4, e.z], [e.x, y + HEIGHT + 0.2, e.z], 0.07, color);
      b.ball(0.15, '#ffd45e', { x: e.x, y: y + HEIGHT + 0.3, z: e.z, detail: 7, glow: 0.8 });
      if (!e.post) this.world.collision.addPost(e.x, e.z, 0.1);
      e.post = true;
      return [e.x, y + HEIGHT, e.z];
    });
  }

  drawBunting(b, place, group) {
    const near = place.pairs.slice(0, 5);
    near.forEach((pair, i) => {
      const [from, to] = this.poles(b, pair, '#fff1d2');
      if (i !== 1) return bunting(b, from, to, i);
      group.add(this.banner(pair, from, to, `${WELCOMES[place.region.id]} ${COURIER_NAME}!`));
    });
  }

  /** A cloth right across the road, readable from both sides. */
  banner({ turn }, from, to, words) {
    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 150;
    const g = c.getContext('2d');
    g.fillStyle = '#fff6e4';
    g.fillRect(0, 0, 1024, 150);
    g.fillStyle = '#d8432f';
    g.fillRect(0, 0, 1024, 16);
    g.fillRect(0, 134, 1024, 16);
    g.font = '700 100px Georgia, serif';
    g.textAlign = 'center';
    g.fillText(words, 512, 111, 970);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 4;
    const width = Math.hypot(to[0] - from[0], to[2] - from[2]) - 0.3;
    const cloth = new THREE.Group();
    const material = new THREE.MeshLambertMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.25 });
    for (const s of [0, Math.PI]) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(width, width * 0.145), material);
      m.rotation.y = s;
      cloth.add(m);
    }
    cloth.position.set((from[0] + to[0]) / 2, (from[1] + to[1]) / 2 - 0.65, (from[2] + to[2]) / 2);
    cloth.rotation.y = turn;
    return cloth;
  }

  drawStalls(b, place) {
    place.stalls.forEach(({ x, z, turn }, n) => {
      const y = this.world.field.sample(x, z);
      const color = [place.region.tint, '#d8432f', '#2b8f8a', '#ffb52e'][n % 4];
      b.at(x, y, z, turn, () => {
        for (const s of [-1, 1]) for (const c of [-0.7, 0.7]) b.beam([s * 1.3, -0.4, c], [s * 1.3, c > 0 ? 2.25 : 2.6, c], 0.05, '#7a5538');
        for (let i = 0; i < 6; i++) b.box(0.52, 0.05, 2, i % 2 ? '#fff6e4' : color, { x: (i - 2.5) * 0.52, y: 2.4, rx: 0.21, dark: 0 });
        b.box(2.5, 0.85, 0.8, '#b98a58', { y: 0 });
        for (let i = 0; i < 10; i++) b.ball(0.14, ['#f2a33a', '#7cc04a', '#e4573d', '#b8437c'][(i + n) % 4], { x: (i % 5) * 0.45 - 0.9, y: 0.95, z: i > 4 ? 0.2 : -0.15, detail: 6 });
        for (const s of [-1, 1]) b.ball(0.19, '#ffdf9a', { x: s * 1.05, y: 2.05, z: 0.8, sy: 1.2, detail: 8, glow: -0.7 });
        // Flower tubs at both ends.
        for (const s of [-1, 1]) {
          b.tube(0.34, 0.26, 0.42, '#a8432f', { x: s * 1.9, sides: 10 });
          for (let i = 0; i < 7; i++) b.ball(0.13, FLAGS[(i + n) % 5], { x: s * 1.9 + Math.cos(i * 2.4) * 0.2, y: 0.52 + (i % 3) * 0.1, z: Math.sin(i * 2.4) * 0.2, detail: 6 });
        }
      });
      if (!place.stalls[n].wall) this.world.collision.addWall(x, z, 1.4, 0.5, turn);
      place.stalls[n].wall = true;
    });
  }

  drawLanterns(b, place) {
    const strung = place.pairs.map((pair) => this.poles(b, pair, '#3a4a55'));
    strung.forEach(([from, to], i) => {
      if (i !== 1) lanternString(b, [from[0], from[1] - 0.25, from[2]], [to[0], to[1] - 0.25, to[2]], 7, 0.45);
      for (const p of [from, to]) b.ball(0.34, place.region.tint, { x: p[0], y: p[1] - 0.75, z: p[2], sy: 1.35, detail: 9, glow: -0.55, dark: 0 });
    });
  }
}
