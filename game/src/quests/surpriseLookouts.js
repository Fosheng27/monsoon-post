// Three hidden telescopes. Look through one and the isles give up a secret.
import * as THREE from '../../vendor/three.module.min.js';
import { drawTelescope } from '../actors/roadsideCast.js';
import { Site } from '../places/houseKit.js';
import { LANDMARKS } from '../world/regions.js';
import { DISCOVERIES } from './discoveries.js';

const PLACES = [
  { id: 'lookout-tallow', name: 'Lookout: Lantern Point', x: -846, z: 238, toward: [-520, 246] },
  { id: 'lookout-steps', name: 'Lookout: The Top Step', x: -496, z: -168, toward: [-560, 262] },
  { id: 'lookout-saddle', name: 'Lookout: The Edge of the Saddle', x: 172, z: -222, toward: [590, -190] },
];

/** The telescopes are part of the scenery, so they are built with the world. */
export function buildLookouts(world) {
  for (const place of PLACES) {
    const site = new Site(world, place.id);
    place.y = world.field.sample(place.x, place.z) + 0.1;
    place.turn = Math.atan2(place.toward[0] - place.x, place.toward[1] - place.z);
    site.b.at(place.x, place.y, place.z, place.turn, () => drawTelescope(site.b));
    site.finish(420);
    world.collision.keepClear(place.x, place.z, 9);
    world.collision.addPost(place.x + Math.sin(place.turn) * 0.7, place.z + Math.cos(place.turn) * 0.7, 0.3);
  }
}

export class Lookouts {
  constructor(game, surprises) {
    this.game = game;
    this.surprises = surprises;
    this.view = null;
  }

  reset() {
    this.view = null;
  }

  options() {
    if (this.view || this.game.mode !== 'foot') return [];
    const p = this.game.body.position;
    return PLACES.map((place) => [Math.hypot(place.x - p.x, place.z - p.z), 3.4, 'Look through the telescope', () => this.look(place)]);
  }

  look(place) {
    const { game } = this;
    const { journey } = game;
    const away = (o) => Math.hypot(o.x - place.x, o.z - place.z);
    const secret = DISCOVERIES.filter((d) => !journey.found.includes(d.id) && !journey.spied.includes(d.id)).sort((a, b) => away(a) - away(b))[0];
    const sights = [...LANDMARKS].sort((a, b) => away(a) - away(b)).slice(0, 2).map((l) => ({ name: l.name, x: l.x, z: l.z, y: game.field.sample(l.x, l.z) + l.height * 0.6 }));
    if (secret) {
      journey.spied.push(secret.id);
      sights.push({ name: `${secret.name}: marked on your chart`, x: secret.x, z: secret.z, y: Math.max(0, game.field.sample(secret.x, secret.z)) + 3, close: true });
    }
    this.view = { place, sights, time: 0, shown: -1 };
    game.ui.hud.hide(true);
  }

  /** True while an eye is at the glass. */
  get looking() {
    return !!this.view;
  }

  update(dt) {
    const { view, game } = this;
    if (!view) return;
    view.time += dt;
    const i = Math.floor(view.time / 2.7);
    const s = view.sights[i];
    if (!s || (view.time > 0.6 && game.input.hit('KeyE'))) {
      this.view = null;
      game.input.pressed.clear();
      game.chase.hold(null);
      game.ui.hud.hide(false);
      this.surprises.finish(view.place.id, 10, view.place.name, 'You leave the bench a little warmer for the next pair of eyes.');
      return;
    }
    if (i !== view.shown) {
      view.shown = i;
      game.audio.chime('tick');
      game.ui.hud.banner(s.name, 'E puts the glass down');
    }
    const eye = new THREE.Vector3(view.place.x, view.place.y + 1.7, view.place.z);
    const look = new THREE.Vector3(s.x, s.y, s.z);
    const reach = eye.distanceTo(look);
    // Far sights are brought nearer, the way a good glass does it.
    const near = eye.clone().lerp(look, Math.max(0, 1 - (s.close ? 60 : 210) / reach));
    near.y += s.close ? 22 : 14 + reach * 0.02;
    near.y = Math.max(near.y, game.field.sample(near.x, near.z) + 12);
    game.chase.hold({ eye: near, look, fov: 42, rate: 3.2 });
  }
}
