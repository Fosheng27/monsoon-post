// Relighting the seven lights: oil, the winding of the lamp, the camera scene, and the last light of all.
import * as THREE from '../../vendor/three.module.min.js';
import { LAMP_REACH } from '../places/lighthouses.js';
import { LAMP_REGION } from '../places/townSpirit.js';
import { LIGHTHOUSES, REGIONS, regionById } from '../world/regions.js';
import { openToRelight } from './journey.js';
import { clamp, lerp, smoothstep } from '../core/mathTools.js';

const AUDIENCE = [
  { skin: '#7a4a30', coat: '#2f8f7f', trim: '#ffd45e', legs: '#4a3b34', hair: '#2a2020', style: 'curly', outfit: 'apron', hat: 'straw' },
  { skin: '#d09a6c', coat: '#d8643c', trim: '#fff1d2', legs: '#d8643c', hair: '#3a2820', style: 'long', outfit: 'dress' },
  { skin: '#a56a44', coat: '#5a6fa8', trim: '#fff1d2', legs: '#2f3a4a', hair: '#d8d2c8', style: 'short', outfit: 'vest', hat: 'cap', hatColor: '#d8432f' },
];

export class Lightkeeping {
  constructor(game) {
    this.game = game;
    this.scene = null;
    /** Three people who come up to every relit lamp, whatever the hour. */
    this.audience = AUDIENCE.map((look) => {
      const person = game.islanders.add(look, 0, 0, 0, 0);
      person.hidden = true;
      return person;
    });
  }

  gather({ spec, facing }) {
    this.audience.forEach((p, i) => {
      const a = facing + [-0.75, 0.55, 0.95][i];
      const reach = 9 + i * 1.3;
      const x = spec.x + Math.sin(a) * reach;
      const z = spec.z + Math.cos(a) * reach;
      Object.assign(p, { x, z, homeX: x, homeZ: z, homeYaw: facing + Math.PI, yaw: facing + Math.PI, hidden: this.game.field.sample(x, z) < 0.5, goal: null });
    });
  }

  /** Why a light cannot be lit yet, or null when it can. */
  obstacle(light) {
    const { journey } = this.game;
    if (light.last && openToRelight(journey, light)) return 'The last flame has to come by road. It is waiting at Old Tallow Light';
    if (!openToRelight(journey, light)) return `The Stormwatch wakes last. ${LIGHTHOUSES.length - 1 - journey.lit.length} other lights are still dark`;
    if (journey.oil < light.oil) return `Needs ${light.oil} lamp oil, you carry ${journey.oil}. Deliver parcels to earn it`;
    return null;
  }

  /** carried: the flame of the last light arrives by gull, not by courier. */
  relight(light, carried = false) {
    const { game } = this;
    const { journey } = game;
    const reason = carried ? null : this.obstacle(light);
    if (reason) {
      game.ui.hud.toast(reason, 'warn');
      return;
    }
    journey.oil -= light.oil;
    journey.lit.push(light.id);
    journey.delay += 0.5;
    if (journey.tracked === `light:${light.id}`) journey.tracked = null;
    const tower = game.lighthouses.byId(light.id);
    this.scene = { tower, light, time: 0, length: light.last ? 14 : 10.5, caught: false, answered: false };
    game.audio.lampCatches(light.last);
    game.ui.hud.hide(true);
    game.save();
  }

  /** Dark, a spark, then light over everything: the lamp first, the isles a moment later. Returns true while it runs. */
  update(dt) {
    const s = this.scene;
    if (!s) return false;
    const { game } = this;
    s.time += dt;
    game.renderer.toneMappingExposure = this.exposure(s.time);
    if (s.time > 1.25 && !s.caught) this.catchFire(s);
    if (s.time > 3 && !s.answered) this.islesAnswer(s);
    game.chase.hold(s.time < 2.2 ? this.fromTheDoor(s) : this.fromTheAir(s));
    const skipped = s.time > 3.5 && (game.input.hit('KeyE') || game.input.hit('Space'));
    if (s.time > s.length || skipped) this.finish(s);
    return true;
  }

  /** A lamp deserves the dark: for the length of the scene the sky runs on to nightfall, and then back. */
  skyHour(hour) {
    const s = this.scene;
    if (!s || hour > 18.9 || hour < 5) return hour;
    const fall = smoothstep(0, 1.3, s.time) * (1 - smoothstep(s.length - 1.8, s.length, s.time));
    return lerp(hour, 19.35, fall);
  }

  /** The world holds its breath, flares, and settles. */
  exposure(t) {
    if (t < 1.2) return lerp(1, 0.7, clamp(t / 0.9));
    if (t < 1.7) return lerp(0.7, 1.35, clamp((t - 1.2) / 0.35));
    return lerp(1.35, 1, clamp((t - 1.7) / 1.6));
  }

  catchFire({ tower, light }) {
    const { game } = this;
    this.scene.caught = true;
    this.gather(tower);
    game.lighthouses.light(light.id);
    tower.glow = 0.7;
    game.audio.chime('light');
    game.celebration.sendWave(tower.spec.x, tower.spec.y, tower.spec.z);
    game.player.cheerTime = 3.2;
    const { lit } = game.journey;
    game.ui.hud.banner(light.name, light.last ? 'Seven lights burning. The ships can see the way home.' : `${lit.length} of ${LIGHTHOUSES.length} lights burning. The storm falls back, and the monsoon waits half a day more.`);
  }

  /** Lanterns go up from the nearest village, and everyone who can see it cheers. */
  islesAnswer({ tower }) {
    const { game } = this;
    this.scene.answered = true;
    const { x, z } = tower.spec;
    const near = REGIONS.reduce((a, b) => (Math.hypot(b.x - x, b.z - z) < Math.hypot(a.x - x, a.z - z) ? b : a));
    const reach = Math.hypot(near.x - x, near.z - z);
    // A far-off village still sends some lanterns where the courier can see them.
    const t = Math.min(1, 110 / reach);
    game.celebration.releaseLanterns(game.field, x + (near.x - x) * t, z + (near.z - z) * t);
    game.islanders.cheerNear(x, z, 400, 9);
    game.audio.cheer();
  }

  /** One lamp changes a whole coast: its street hangs out lanterns, and a Lamp Run opens. */
  openRegion(light) {
    const { game } = this;
    const id = LAMP_REGION[light.id];
    game.world.spirit.refresh(game.journey);
    game.fame.refresh();
    const run = game.lampRuns.courses.find((c) => c.id === light.id);
    const first = game.journey.lit.length === 1 ? 'Stop under the lantern arch and press E to race.' : 'Beat the clock for gold.';
    game.moments.regionLit({ name: regionById(id).name, spot: game.world.spots[id], news: `New: ${run.name}. ${first}` });
    game.rewards.add(200, 'lighthouse');
    game.rewards.unveil();
  }

  fromTheDoor({ tower }) {
    const { x, z, y } = tower.spec;
    const a = tower.facing + 0.42;
    const ground = Math.max(this.game.field.sample(x + Math.sin(a) * 17, z + Math.cos(a) * 17), 0);
    return { eye: new THREE.Vector3(x + Math.sin(a) * 17, Math.max(ground, y - 4) + 1.5, z + Math.cos(a) * 17), look: new THREE.Vector3(x, y + tower.height * 0.62, z), fov: 74, rate: 5 };
  }

  fromTheAir({ tower, light, time }) {
    const { x, z } = tower.spec;
    // With the storm about, look over the lamp at the rain it drives off.
    const stormy = this.game.front.called && this.game.front.x > x - LAMP_REACH - 250;
    const a = stormy ? Math.PI * 0.5 - 0.75 + (time - 2.2) * 0.17 : tower.facing + 0.5 + (time - 2.2) * 0.17;
    const reach = light.last ? 74 : stormy ? 62 : 48;
    return { eye: new THREE.Vector3(x + Math.sin(a) * reach, tower.lampY + 4 + time * 0.9, z + Math.cos(a) * reach), look: new THREE.Vector3(x, tower.lampY - 5, z), fov: 56, rate: 1.9 };
  }

  finish({ tower, light }) {
    const { game } = this;
    // Come back to the courier at the door, seen from the open side.
    game.chase.snapTo(game.player.position, tower.facing + 2.35);
    this.scene = null;
    game.renderer.toneMappingExposure = 1;
    game.input.pressed.clear();
    game.chase.hold(null);
    game.ui.hud.hide(false);
    if (light.last) return game.ending.begin();
    this.openRegion(light);
  }

  /** Between lit lamps a courier travels like a letter. */
  lampPost(from) {
    const { game } = this;
    const others = game.lighthouses.towers.filter((t) => t.lit && t.spec.id !== from.id);
    const choices = game.trials.replays(from).concat(others.map((t) => ({ label: t.spec.name, pick: () => game.player.place(t.door.x, t.door.z, t.facing) })));
    choices.push({ label: 'Stay here', pick: () => {} });
    game.ui.dialog.open({ speaker: from.name, role: 'Lamp line', text: others.length ? 'Keepers used to send letters along the beams. A courier is only a heavy letter.' : 'Light another lamp, and you can travel between them.', choices });
  }
}
