// The people of Pelita: a named face at each counter, and neighbours who work, stroll, greet and cheer.
import { TAU, ease, turnToward, wrapAngle } from '../core/mathTools.js';
import { seededRandom } from '../core/random.js';
import { ISLANDERS } from '../quests/deliveryJobs.js';
import { regionById } from '../world/regions.js';
import { createPerson } from './personModel.js';
import { posePerson } from './personPose.js';

const SKINS = ['#8d5a3a', '#c98a5e', '#6d412b', '#b97a50', '#dca67c'];
const HAIRS = ['#1f1a18', '#5a3a26', '#cfc8bd', '#3a2620', '#8a4a2a'];
const SEEN = 75;

/** Trades of the isles: what they wear and what they do all day. */
const TRADES = {
  baker: { outfit: 'apron', coat: '#d98aa0', trim: '#fff6e4', legs: '#5a4a52', hat: 'scarf', hatColor: '#fff6e4', style: 'bun', tool: 'basket' },
  sweeper: { outfit: 'dress', coat: '#2b8f8a', trim: '#ffd45e', legs: '#2b8f8a', hat: 'scarf', hatColor: '#ff9f6b', style: 'bun', tool: 'broom' },
  fisher: { outfit: 'vest', coat: '#e9e2d0', trim: '#e8a02e', legs: '#34506a', shorts: true, hat: 'wool', hatColor: '#d8432f', beard: true, tool: 'rod' },
  carpenter: { outfit: 'apron', coat: '#6f8fb0', trim: '#a8602f', legs: '#6b5a3e', hat: 'cap', hatColor: '#4f7f86', tool: 'hammer' },
  gardener: { outfit: 'shirt', coat: '#e4573d', trim: '#fff1d2', legs: '#4f6a45', sleeves: 'short', hat: 'sun', hatColor: '#e8cf8a', style: 'tail', tool: 'can' },
  farmer: { outfit: 'shirt', coat: '#6f9f8a', trim: '#f3e4c0', legs: '#6b5a3e', shorts: true, sleeves: 'short', belt: '#6d3d22', hat: 'straw', hatColor: '#dcc07a', tool: 'rake' },
  reader: { outfit: 'jacket', coat: '#6a55b8', trim: '#e9e2d0', legs: '#34404c', glasses: true, style: 'curly', tool: 'book' },
  walker: { outfit: 'dress', coat: '#f4b52e', trim: '#d8432f', legs: '#f4b52e', style: 'long', hat: 'band', hatColor: '#fff6e4', tool: 'basket' },
  docker: { outfit: 'vest', coat: '#c9d3d6', trim: '#ee7a2e', legs: '#34404c', hat: 'hard', hatColor: '#f4b52e', tool: 'hammer' },
  child: { outfit: 'shirt', coat: '#ff7d5a', trim: '#fff6e4', legs: '#2b5a7c', shorts: true, sleeves: 'short', hat: 'cap', hatColor: '#2f6fa3', size: 0.72 },
};
const CROWD = {
  town: ['sweeper', 'baker', 'fisher', 'carpenter', 'walker', 'child', 'reader', 'gardener', 'child', 'walker'],
  harbour: ['docker', 'docker', 'fisher'],
  beach: ['walker', 'child', 'fisher', 'gardener'],
  terraces: ['farmer', 'farmer', 'gardener'],
  mangroves: ['fisher'],
  pass: ['reader'],
};

export class Islanders {
  constructor(world) {
    this.world = world;
    this.people = [];
    this.byRegion = {};
    const random = seededRandom(909);
    for (const [region, who] of Object.entries(ISLANDERS)) {
      const spot = world.spots[region];
      this.byRegion[region] = this.add(who.look, spot.x - Math.sin(spot.turn) * 0.6, spot.z - Math.cos(spot.turn) * 0.6, spot.turn, 0);
    }
    for (const [region, trades] of Object.entries(CROWD)) {
      const r = regionById(region);
      const spot = world.spots[region];
      trades.forEach((trade, i) => {
        const pick = (list) => list[Math.floor(random() * list.length)];
        const look = { boots: '#5a3b28', skin: pick(SKINS), hair: pick(HAIRS), size: 0.93 + random() * 0.12, ...TRADES[trade] };
        let [x, z] = [spot.x, spot.z];
        for (let t = 0; t < 60; t++) {
          const a = random() * TAU;
          // The first few stay near the counter, where a new courier will meet them.
          const d = 8 + random() * (region === 'town' ? (i < 4 ? 20 : 60) : 26);
          [x, z] = [spot.x + Math.cos(a) * d, spot.z + Math.sin(a) * d];
          if (world.field.sample(x, z) > 1.2 && world.collision.isClear(x, z, 0.5) && world.roads.nearestAnywhere(x, z).distance > 5.6 && Math.hypot(x - r.x, z - r.z) < r.radius) break;
        }
        this.add(look, x, z, random() * TAU, trade === 'fisher' || trade === 'reader' ? 0 : 3 + random() * 6);
      });
    }
  }

  /** Somebody for every field that was sown. */
  settleFields(farmers) {
    const trades = ['farmer', 'gardener', 'farmer', 'walker', 'gardener'];
    farmers.forEach((f, i) => this.add({ boots: '#5a3b28', skin: SKINS[i % SKINS.length], hair: HAIRS[i % HAIRS.length], ...TRADES[trades[i % trades.length]] }, f.x, f.z, f.yaw, 4));
  }

  add(look, x, z, yaw, roam) {
    const model = createPerson(look);
    model.root.visible = false;
    this.world.scene.add(model.root);
    const person = { model, x, z, homeX: x, homeZ: z, yaw, homeYaw: yaw, roam, goal: null, wait: Math.random() * 6, stride: 0, speed: 0, wave: 0, cheer: 0, greeted: 0 };
    this.people.push(person);
    return person;
  }

  /** Everyone within reach throws their arms up. */
  cheerNear(x, z, reach, seconds) {
    for (const p of this.people) if (Math.hypot(p.x - x, p.z - z) < reach) p.cheer = seconds * (0.7 + Math.random() * 0.5);
  }

  /** Nobody stands still for a bumper: hop out of the van's way, arms up. */
  stepAside(p, van, dt) {
    const [dx, dz] = [p.x - van.position.x, p.z - van.position.z];
    const [sin, cos] = [Math.sin(van.yaw), Math.cos(van.yaw)];
    const ahead = dx * sin + dz * cos;
    const side = dx * cos - dz * sin;
    const reach = 2.6 + Math.abs(van.speed) * 0.45;
    if (Math.abs(side) > 1.9 || ahead > reach || ahead < -2.6) return;
    const way = Math.sign(side) || 1;
    const step = (2.2 + Math.abs(van.speed) * 0.55) * dt;
    const next = { x: p.x + cos * way * step, y: this.world.field.sample(p.x, p.z), z: p.z - sin * way * step };
    this.world.collision.resolve(next, 0.4);
    Object.assign(p, { x: next.x, z: next.z, goal: null, speed: 3 });
    p.stride += dt * 9;
    if (Math.abs(van.speed) > 4) p.cheer = Math.max(p.cheer, 0.5);
  }

  update(dt, time, body, vehicle = null) {
    for (const p of this.people) {
      // In conversation they face the middle ground between the courier and the view.
      const dx = (p.partner ?? body).x - p.x;
      const dz = (p.partner ?? body).z - p.z;
      const d = Math.hypot(dx, dz);
      p.cheer = Math.max(0, p.cheer - dt);
      p.model.root.visible = d < SEEN && !p.hidden;
      if (d > SEEN) continue;
      p.model.skin.castShadow = d < 35;
      p.greeted = Math.max(0, p.greeted - dt);
      p.wave = Math.max(0, p.wave - dt);
      if (d < 10 && p.greeted === 0) {
        p.wave = 1.8;
        p.greeted = 30;
      }
      const toward = Math.atan2(dx, dz);
      const facing = d < 5 || p.partner || p.wave > 0 || p.cheer > 0;
      if (facing) p.yaw = turnToward(p.yaw, toward, ease(5, dt));
      else if (!p.roam) p.yaw = turnToward(p.yaw, p.homeYaw, ease(2, dt));
      this.stroll(p, dt, facing);
      if (vehicle) this.stepAside(p, vehicle, dt);
      const strayed = Math.hypot(p.x - p.homeX, p.z - p.homeZ) > 0.7;
      if (!p.roam && strayed && !p.goal && !p.partner && d > 6) p.goal = { x: p.homeX, z: p.homeZ };
      const y = this.world.collision.groundAt(p.x, p.z, 1e5);
      const turn = wrapAngle(toward - p.yaw);
      posePerson(p.model, dt, {
        speed: p.speed, stride: p.stride, time: time + p.homeX, wave: p.wave, cheer: p.cheer, work: !facing || !p.roam,
        lookYaw: d < 14 && Math.abs(turn) < 1.9 ? turn : null,
      });
      p.model.root.position.set(p.x, y, p.z);
      p.model.root.rotation.y = p.yaw;
    }
  }

  stroll(p, dt, stop) {
    p.speed += ((p.goal && !stop ? 1.25 : 0) - p.speed) * ease(6, dt);
    if (p.goal && !stop) {
      const dx = p.goal.x - p.x;
      const dz = p.goal.z - p.z;
      p.yaw = turnToward(p.yaw, Math.atan2(dx, dz), ease(5, dt));
      const next = { x: p.x + Math.sin(p.yaw) * p.speed * dt, y: this.world.field.sample(p.x, p.z), z: p.z + Math.cos(p.yaw) * p.speed * dt };
      const bump = this.world.collision.resolve(next, 0.4);
      p.x = next.x;
      p.z = next.z;
      if (bump || Math.hypot(dx, dz) < 0.6) p.goal = null;
      p.stride += p.speed * dt * 2.5;
    } else if (p.roam) {
      p.wait -= dt;
      if (p.wait < 0) {
        p.wait = 5 + Math.random() * 9;
        const a = Math.random() * TAU;
        p.goal = { x: p.homeX + Math.cos(a) * p.roam, z: p.homeZ + Math.sin(a) * p.roam };
      }
    }
  }
}
