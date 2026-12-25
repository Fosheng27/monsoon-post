// Relighting the seven lights: oil, the winding of the lamp, the camera scene, and the last light of all.
import * as THREE from '../../vendor/three.module.min.js';
import { LIGHTHOUSES } from '../world/regions.js';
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
    game.lighthouses.light(light.id);
    game.audio.chime('light');
    const tower = game.lighthouses.byId(light.id);
    this.scene = { tower, light, time: 0, length: light.last ? 11 : 6.5 };
    game.ui.hud.hide(true);
    game.ui.hud.banner(light.name, light.last ? 'Seven lights burning. The ships can see the way home.' : `${journey.lit.length} of ${LIGHTHOUSES.length} lights burning. The monsoon hesitates: half a day more.`);
    game.save();
  }

  /** The camera circles the newly lit lamp. Returns true while the scene runs. */
  update(dt) {
    const s = this.scene;
    if (!s) return false;
    s.time += dt;
    const { x, z } = s.tower.spec;
    const a = s.tower.facing + 0.7 + s.time * 0.2;
    const reach = s.light.last ? 74 : 46;
    const y = s.tower.lampY;
    this.game.chase.hold({ eye: new THREE.Vector3(x + Math.sin(a) * reach, y + 5 + s.time * 0.8, z + Math.cos(a) * reach), look: new THREE.Vector3(x, y - 5, z), fov: 56, rate: 1.7 });
    if (s.time > s.length) {
      this.scene = null;
      this.game.chase.hold(null);
      this.game.ui.hud.hide(false);
      if (s.light.last) this.game.ending.begin();
    }
    return true;
  }
}
