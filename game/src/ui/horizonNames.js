// Names on the horizon: the two or three landmarks you are looking at, each with its distance, and never in each other's way.
import { Vector3 } from '../../vendor/three.module.min.js';
import { LANDMARKS } from '../world/regions.js';
import { sheet } from './interfaceScale.js';

const MOST = 3;
const [NEAR, FAR] = [170, 1700];
const [HALF, TALL] = [92, 46];
/** The task card and the clock keep this much of either side to themselves. */
const CARD = 345;

export class HorizonNames {
  constructor(parent) {
    this.labels = Array.from({ length: MOST }, () => {
      const root = document.createElement('div');
      root.className = 'horizon';
      root.innerHTML = '<b></b><span></span>';
      parent.append(root);
      return { root, name: root.firstChild, distance: root.lastChild };
    });
    this.hud = parent;
    this.point = new Vector3();
    this.wait = 0;
    this.chosen = [];
  }

  /** Everything tall enough to have a name; the top is where its label hangs. */
  places(game) {
    return this.list ??= [
      ...LANDMARKS.map((l) => ({ name: l.name, x: l.x, z: l.z, y: Math.max(game.field.sample(l.x, l.z), 0) + (l.height ?? 40) })),
      ...game.lighthouses.towers.map((t) => ({ name: t.spec.name, x: t.spec.x, z: t.spec.z, y: t.lampY + 7 })),
    ];
  }

  /** Is the top in plain sight, or is there a hill before it? */
  sees(game, p) {
    const { x, y, z } = game.camera.position;
    for (let i = 1; i < 14; i++) {
      const t = i / 14;
      if (game.field.sample(x + (p.x - x) * t, z + (p.z - z) * t) > y + (p.y - y) * t) return false;
    }
    return true;
  }

  project(game, p) {
    this.point.set(p.x, p.y, p.z).project(game.camera);
    if (this.point.z > 1) return null;
    return { x: (this.point.x * 0.5 + 0.5) * sheet.width, y: (0.5 - this.point.y * 0.5) * sheet.height };
  }

  choose(game) {
    const eye = game.camera.position;
    const goal = game.navigation.goal;
    this.chosen = this.places(game).map((p) => ({ p, away: Math.hypot(p.x - eye.x, p.z - eye.z), at: this.project(game, p) }))
      .filter(({ p, away, at }) => at && away > NEAR && away < FAR && at.x > 330 && at.x < sheet.width - 330 && at.y > 80 && at.y < sheet.height * 0.62 && !(goal && Math.hypot((goal.mark ?? goal).x - p.x, (goal.mark ?? goal).z - p.z) < 60) && this.sees(game, p))
      .sort((a, b) => a.away - b.away).slice(0, MOST).map(({ p }) => p);
  }

  update(dt, game) {
    const quiet = game.busy || game.moments.active || game.storm.active || game.gang.active || game.lampRuns.run || game.sides.flying || this.hud.querySelector('.banner.on');
    this.wait -= dt;
    if (this.wait <= 0) {
      this.wait = 0.4;
      this.choose(game);
    }
    const taken = [];
    const box = this.hud.querySelector('.place.on');
    if (box) {
      const [, x, y] = /translate\(([-\d.]+)px, ([-\d.]+)px/.exec(box.style.transform) ?? [0, -999, -999];
      taken.push({ x: +x, y: +y - 30 });
    }
    this.labels.forEach((label, i) => {
      const p = this.chosen[i];
      const at = !quiet && p && this.project(game, p);
      const free = at && at.y > 112 && at.x > CARD + HALF && at.x < sheet.width - CARD && taken.every((t) => Math.abs(t.x - at.x) > HALF * 1.9 || Math.abs(t.y - at.y) > TALL);
      label.root.classList.toggle('on', !!free);
      if (!free) return;
      taken.push(at);
      const away = Math.hypot(p.x - game.camera.position.x, p.z - game.camera.position.z);
      label.root.style.transform = `translate(${at.x.toFixed(1)}px, ${at.y.toFixed(1)}px)`;
      const words = away > 950 ? `${(away / 1000).toFixed(1)} km` : `${Math.round(away / 10) * 10} m`;
      if (label.name.textContent !== p.name) label.name.textContent = p.name;
      if (label.distance.textContent !== words) label.distance.textContent = words;
    });
  }
}
