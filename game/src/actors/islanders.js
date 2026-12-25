// The people of Pelita: a named face at each counter and neighbours who stroll about their day.
import { TAU, ease, turnToward } from '../core/mathTools.js';
import { seededRandom } from '../core/random.js';
import { ISLANDERS } from '../quests/deliveryJobs.js';
import { regionById } from '../world/regions.js';
import { createPerson, posePerson } from './personModel.js';

const COATS = ['#e4573d', '#2b8f8a', '#f4b52e', '#6a55b8', '#e9e2d0', '#4f9a6a', '#d98aa0'];
const SKINS = ['#8d5a3a', '#c98a5e', '#6d412b', '#b97a50', '#dca67c'];
const HATS = ['straw', 'scarf', 'none', 'band', 'none'];
const SEEN = 75;

export class Islanders {
  constructor(world) {
    this.world = world;
    this.people = [];
    const random = seededRandom(909);
    for (const [region, who] of Object.entries(ISLANDERS)) {
      const spot = world.spots[region];
      this.add(who.look, spot.x - Math.sin(spot.turn) * 1.7, spot.z - Math.cos(spot.turn) * 1.7, spot.turn, 0);
    }
    const crowd = { town: 9, harbour: 3, beach: 4, terraces: 3, mangroves: 1, pass: 1 };
    for (const [region, count] of Object.entries(crowd)) {
      const r = regionById(region);
      const spot = world.spots[region];
      for (let i = 0; i < count; i++) {
        const pick = (list) => list[Math.floor(random() * list.length)];
        const look = { skin: pick(SKINS), coat: pick(COATS), legs: pick(['#34404c', '#6b5a3e', '#2b5a7c']), boots: '#5a3b28', hair: pick(['#1f1a18', '#5a3a26', '#cfc8bd']), hat: pick(HATS), hatColor: pick(COATS), bun: random() < 0.4, size: 0.9 + random() * 0.14 };
        let [x, z] = [spot.x, spot.z];
        for (let t = 0; t < 40; t++) {
          const a = random() * TAU;
          const d = 9 + random() * (region === 'town' ? 60 : 26);
          [x, z] = [spot.x + Math.cos(a) * d, spot.z + Math.sin(a) * d];
          if (world.field.sample(x, z) > 1.2 && world.collision.isClear(x, z, 0.5) && world.roads.nearestAnywhere(x, z).distance > 6 && Math.hypot(x - r.x, z - r.z) < r.radius) break;
        }
        this.add(look, x, z, random() * TAU, 3 + random() * 6);
      }
    }
  }

  add(look, x, z, yaw, roam) {
    const model = createPerson(look);
    model.root.visible = false;
    this.world.scene.add(model.root);
    this.people.push({ model, x, z, homeX: x, homeZ: z, yaw, homeYaw: yaw, roam, goal: null, wait: Math.random() * 6, stride: 0, speed: 0, wave: 0, greeted: 0 });
  }

  update(dt, time, body) {
    for (const p of this.people) {
      const dx = body.x - p.x;
      const dz = body.z - p.z;
      const d = Math.hypot(dx, dz);
      p.model.root.visible = d < SEEN;
      if (d > SEEN) continue;
      p.model.skin.castShadow = d < 35;
      p.greeted = Math.max(0, p.greeted - dt);
      p.wave = Math.max(0, p.wave - dt);
      if (d < 9 && p.greeted === 0) {
        p.wave = 1.6;
        p.greeted = 40;
      }
      const facing = d < 7 || p.wave > 0;
      if (facing) p.yaw = turnToward(p.yaw, Math.atan2(dx, dz), ease(5, dt));
      else if (!p.roam) p.yaw = turnToward(p.yaw, p.homeYaw, ease(2, dt));
      this.stroll(p, dt, facing);
      const y = this.world.collision.groundAt(p.x, p.z, 1e5);
      posePerson(p.model, dt, { speed: p.speed, stride: p.stride, time: time + p.homeX, wave: p.wave });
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
      p.stride += p.speed * dt * 2.3;
    } else if (p.roam) {
      p.wait -= dt;
      if (p.wait < 0) {
        p.wait = 2 + Math.random() * 7;
        const a = Math.random() * TAU;
        p.goal = { x: p.homeX + Math.cos(a) * p.roam, z: p.homeZ + Math.sin(a) * p.roam };
      }
    }
  }
}
