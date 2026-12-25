// Relighting the seven lights: oil, the winding of the lamp, the camera scene, and the last light of all.
import * as THREE from '../../vendor/three.module.min.js';
import { clamp, lerp, smoothstep } from '../core/mathTools.js';
import { LIGHTHOUSES, REGIONS } from '../world/regions.js';
import { openToRelight } from './journey.js';

export class Lightkeeping {
  constructor(game) {
    this.game = game;
    this.scene = null;
  }

  /** Why a light cannot be lit yet, or null when it can. */
  obstacle(light) {
    const { journey } = this.game;
    if (!openToRelight(journey, light)) return `The Stormwatch wakes last. ${LIGHTHOUSES.length - 1 - journey.lit.length} other lights are still dark`;
    if (journey.oil < light.oil) return `Needs ${light.oil} lamp oil, you carry ${journey.oil}. Deliver parcels to earn it`;
    return null;
  }

  relight(light) {
    const { game } = this;
    const { journey } = game;
    const reason = this.obstacle(light);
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
    game.lighthouses.light(light.id);
    tower.glow = 0.7;
    game.audio.chime('light');
    game.celebration.sendWave(tower.spec.x, tower.spec.y, tower.spec.z);
    game.player.cheerTime = 3.2;
    const { lit } = game.journey;
    game.ui.hud.banner(light.name, light.last ? 'Seven lights burning. The ships can see the way home.' : `${lit.length} of ${LIGHTHOUSES.length} lights burning. The monsoon hesitates: half a day more.`);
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

  fromTheDoor({ tower }) {
    const { x, z, y } = tower.spec;
    const a = tower.facing + 0.42;
    const ground = Math.max(this.game.field.sample(x + Math.sin(a) * 17, z + Math.cos(a) * 17), 0);
    return { eye: new THREE.Vector3(x + Math.sin(a) * 17, Math.max(ground, y - 4) + 1.5, z + Math.cos(a) * 17), look: new THREE.Vector3(x, y + tower.height * 0.62, z), fov: 74, rate: 5 };
  }

  fromTheAir({ tower, light, time }) {
    const { x, z } = tower.spec;
    const a = tower.facing + 0.5 + (time - 2.2) * 0.17;
    const reach = light.last ? 74 : 48;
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
    if (light.last) game.ending.begin();
  }
}
