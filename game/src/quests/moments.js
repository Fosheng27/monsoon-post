// The moments worth stopping for: a delivery, a saved parcel, a new rank, a gift, a region lit up. Short, and any key ends them.
import * as THREE from '../../vendor/three.module.min.js';
import { clamp, lerp, wrapAngle } from '../core/mathTools.js';
import { MomentCard } from '../ui/momentCard.js';

const SKIP_KEYS = ['KeyE', 'Space', 'Enter', 'Escape'];
const STARS_AT = [0.5, 0.95, 1.4];

export class Moments {
  constructor(game, uiRoot) {
    this.game = game;
    this.card = new MomentCard(uiRoot);
    this.queue = [];
    this.now = null;
    this.after = null;
    addEventListener('mousedown', () => (this.clicked = true));
  }

  /** The world waits for these; the end of a chase is over too quickly to need that. */
  get busy() {
    return !!this.now && !this.now.loose;
  }

  get active() {
    return !!this.now || this.queue.length > 0;
  }

  /** How fast the world runs: a saved parcel is worth seeing slowly. */
  get pace() {
    return this.now?.pace?.(this.time) ?? 1;
  }

  reset() {
    this.queue.length = 0;
    this.after = null;
    if (this.now) this.finish();
  }

  play(moment) {
    this.queue.push(moment);
    if (!this.now) this.advance();
  }

  /** What happens when the last one is over. */
  then(run) {
    if (this.active) this.after = run;
    else run();
  }

  advance() {
    this.now = this.queue.shift() ?? null;
    this.time = 0;
    this.clicked = false;
    if (!this.now) return;
    if (!this.now.loose) {
      this.game.input.release();
      this.game.input.pressed.clear();
      this.game.ui.hud.hide(true);
      this.game.ui.hud.root.classList.add('blank');
      this.game.renderer.toneMappingExposure = 1.32;
    }
    this.now.start?.();
    this.card.show(this.now.html, this.now.look);
  }

  finish() {
    const { game, now } = this;
    this.now = null;
    now.end?.();
    this.card.hide();
    if (this.queue.length) return this.advance();
    game.chase.hold(null);
    if (now.loose) return;
    game.ui.hud.hide(false);
    game.ui.hud.root.classList.remove('blank');
    game.renderer.toneMappingExposure = 1;
    game.input.pressed.clear();
    game.input.grab();
    const { after } = this;
    this.after = null;
    after?.();
  }

  /** Runs on real time, whatever the world does. */
  update(dt) {
    const { now, game } = this;
    if (!now) return;
    this.time += dt;
    now.update?.(this.time, dt);
    if (now.shot) game.chase.hold(now.shot(this.time));
    const pressed = !now.loose && this.time > 0.35 && (this.clicked || SKIP_KEYS.some((k) => game.input.pressed.has(k)));
    this.clicked = false;
    if (pressed || this.time > now.length) this.finish();
  }

  /** While the camera looks away the van keeps to its road by itself; whoever steers in the meantime is obeyed again right after. */
  driver(input) {
    const { now, game } = this;
    if (!input || !now?.loose || !now.shot || (input.turn && !now.shot(this.time))) return input;
    const { van, roads } = game;
    const { road, index } = roads.nearestAnywhere(van.position.x, van.position.z);
    const p = road.points[index];
    const way = p.dx * Math.sin(van.yaw) + p.dz * Math.cos(van.yaw) >= 0 ? 1 : -1;
    const q = road.points[clamp(index + way * Math.round(2 + Math.abs(van.speed) * 0.14), 0, road.points.length - 1)];
    const off = wrapAngle(Math.atan2(q.x - van.position.x, q.z - van.position.z) - van.yaw);
    return { turn: Math.abs(off) > 1.4 ? 0 : clamp(-off * 3.5, -1, 1), drive: now.shot(this.time) ? (van.speed > 17 ? -0.25 : 0.4) : input.drive, held: new Set(), hit: () => false };
  }

  // ---- camera ----

  /** Where to stand to see somebody's good side, with nothing in the way: the camera drifts round them from there. */
  around(at, facing, reach, height, aside) {
    const { collision, field } = this.game;
    const solids = this.game.post.solidsNear(at, at.y, reach + 3).filter((m) => !this.belongs(m));
    let best = null;
    for (const turn of [0.6, -0.6, 0.85, -0.85, 0.35, -0.35, 1.15, -1.15, 1.6, -1.6, 2.2, -2.2, 2.8]) {
      const a = facing + turn;
      const [sin, cos] = [Math.sin(a), Math.cos(a)];
      const clear = collision.clearDistance(at.x, at.y + 1.6, at.z, sin, cos, reach + 1);
      const bank = Math.max(0, field.sample(at.x + sin * reach, at.z + cos * reach) - at.y - height * 0.6);
      const eye = new THREE.Vector3(at.x + sin * reach, at.y + height, at.z + cos * reach);
      // The middle, both sides and the feet: three lines of sight blocked is a wall, one is a post.
      let hidden = 0;
      for (const [side, up] of [[0, 1.3], [1.5, 1.2], [-1.5, 1.2], [0, 0.5]]) {
        const to = new THREE.Vector3(at.x + cos * side, at.y + up, at.z - sin * side).sub(eye);
        const far = to.length();
        if (new THREE.Raycaster(eye, to.normalize(), 0.1, far - 1.7).intersectObjects(solids, false).length) hidden++;
        else if (collision.blocks(eye, { x: at.x + cos * side, z: at.z - sin * side }, 1.7)) hidden++;
      }
      const score = Math.min(0, clear - reach) * 2 - bank * 3 - hidden * 5 - Math.abs(Math.abs(turn) - 0.6);
      if (!best || score > best.score) best = { score, a, way: Math.sign(turn) };
    }
    return (t) => {
      const a = best.a + best.way * t * 0.06;
      const r = reach - Math.min(1.1, t * 0.25);
      const [sin, cos] = [Math.sin(a), Math.cos(a)];
      const [x, z] = [at.x + sin * r, at.z + cos * r];
      return { eye: new THREE.Vector3(x, Math.max(at.y + height, field.sample(x, z) + 0.8), z), look: new THREE.Vector3(at.x + cos * -aside, at.y + 1.35, at.z + sin * aside), fov: 48, rate: 60 };
    };
  }

  belongs(mesh) {
    for (let o = mesh; o; o = o.parent) if (o === this.game.van.model || o === this.game.player.model.root) return true;
    return false;
  }

  /** The hero of the moment, van and courier, card on the left. */
  heroShot() {
    const { game } = this;
    this.standBeside();
    if (game.mode === 'foot') return this.around(game.player.position, game.player.yaw, 4.6, 1.5, 0.9);
    return this.around(game.body.position, game.body.yaw, game.mode === 'boat' ? 9.5 : 7.4, 2.1, 1.7);
  }

  /** For a victory the courier hops out and throws both arms up next to the van. */
  standBeside() {
    const { game } = this;
    if (game.mode === 'van') game.player.showOff = game.travel.exitSpot(game.van, 'van');
    game.player.cheerTime = 9;
    if (game.mode === 'foot') game.player.velocity.set(0, 0, 0);
  }

  standDown() {
    this.game.player.showOff = null;
    this.game.player.cheerTime = 0;
  }

  // ---- the moments ----

  delivery(sum) {
    const { game, card } = this;
    const { audio } = game;
    let landed = 0;
    let shown = false;
    let ticks = 0;
    this.play({
      html: card.delivery(sum), look: 'left', length: sum.record ? 4.9 : 4.3,
      start: () => (this.view = this.heroShot()),
      shot: (t) => this.view(t),
      update: (t) => {
        while (landed < 3 && t > STARS_AT[landed]) {
          card.star(landed, landed < sum.stars);
          if (landed < sum.stars) audio.star(landed);
          landed++;
        }
        const run = clamp((t - 1.75) / 1.15);
        card.count(sum, 1 - (1 - run) ** 2);
        if (run > 0 && run < 1 && t > 1.75 + ticks * 0.07) {
          audio.tone(880 + ticks * 26, 0, 0.05, 0.05, 'triangle');
          ticks++;
        }
        if (t > 3 && !shown) {
          shown = true;
          card.reveal();
          if (sum.record) audio.fanfare(2);
        }
      },
      end: () => this.standDown(),
    });
  }

  reward(step) {
    const { game, card } = this;
    const rank = step.kind === 'rank';
    let hat = false;
    this.play({
      html: rank ? card.rank(step) : card.reward(step), look: rank ? 'rank' : 'left', length: rank ? 4 : 3.1,
      start: () => {
        // New paint belongs in the picture, wherever the van was left.
        if (game.mode === 'foot' && (step.kind === 'paint' || step.wear?.paint)) {
          game.player.showOff = game.travel.exitSpot(game.van, 'van');
          game.player.cheerTime = 9;
          this.view = this.around(game.van.position, game.van.yaw, 7.4, 2.1, 1.7);
        } else this.view = this.heroShot();
        game.audio.fanfare(rank ? 3 : 1);
        if (rank) game.islanders.cheerNear(game.body.position.x, game.body.position.z, 45, 5);
      },
      shot: (t) => this.view(t),
      update: (t) => {
        if (t < 0.45 || hat) return;
        hat = true;
        const { paint } = game.journey.wear;
        if (step.kind === 'paint' || step.wear?.paint) game.van.paint.set(paint, true);
        game.rewards.shown(step);
        const p = game.player.showOff ?? game.body.position;
        game.celebration.confetti(p.x, game.body.position.y + 2.3, p.z, rank ? 110 : 50);
        if (step.kind === 'horn') game.audio.horn(step.id);
      },
      end: () => {
        if (!hat) game.rewards.shown(step);
        this.standDown();
      },
    });
  }

  /** Slow motion: feathers, a spinning scooter and the parcel sailing home. The van keeps rolling and steering. */
  parcelSaved({ thief, line, record }) {
    const { game, card } = this;
    const side = this.openSide(thief);
    this.play({
      loose: true, html: card.saved(line, record), look: 'saved', length: 2.3,
      pace: (t) => (t < 1.15 ? 0.2 : lerp(0.2, 1, clamp((t - 1.15) / 0.35))),
      start: () => {
        game.audio.fanfare(2);
        game.ui.hud.root.classList.add('blank');
      },
      update: (t) => t > 1.5 && game.ui.hud.root.classList.remove('blank'),
      end: () => game.ui.hud.root.classList.remove('blank'),
      shot: (t) => {
        if (t > 1.4) return null;
        const [v, r] = [game.van.position, thief.root.position];
        const mid = new THREE.Vector3((v.x + r.x) / 2, Math.max(v.y, r.y) + 1.1, (v.z + r.z) / 2);
        const a = game.van.yaw + side * (1.05 + t * 0.25);
        const reach = 7.5 + Math.hypot(v.x - r.x, v.z - r.z) * 0.4 - t;
        const [x, z] = [mid.x + Math.sin(a) * reach, mid.z + Math.cos(a) * reach];
        return { eye: new THREE.Vector3(x, Math.max(mid.y + 0.7, game.collision.groundAt(x, z, 1e5) + 0.8), z), look: mid, fov: 50, rate: 60 };
      },
    });
  }

  openSide(thief) {
    const { van, collision } = this.game;
    const p = thief.root.position;
    const room = (s) => collision.clearDistance(p.x, p.y + 1.6, p.z, Math.sin(van.yaw + s * 1.1), Math.cos(van.yaw + s * 1.1), 11);
    return room(1) >= room(-1) ? 1 : -1;
  }

  /** The camera swings round to see what is coming. */
  wave(race, kind) {
    const { game, card } = this;
    this.play({
      html: card.region(kind.title, kind.text), look: 'low', length: 3,
      shot: (t) => {
        const p = game.van.position;
        const a = game.van.yaw + 0.5 - t * 0.09;
        const eye = new THREE.Vector3(p.x + Math.sin(a) * (11 - t), 0, p.z + Math.cos(a) * (11 - t));
        eye.y = Math.max(p.y + 1.3, game.field.sample(eye.x, eye.z) + 0.8);
        const back = race.at(race.s, 0);
        return { eye, look: new THREE.Vector3(lerp(p.x, back.x, 0.3), p.y + 3.4, lerp(p.z, back.z, 0.3)), fov: 58, rate: 60 };
      },
    });
  }

  /** Out of the rain and into the sun: seen from the road ahead, with the whole wall behind the van. */
  outOfTheStorm() {
    const { game } = this;
    const p = game.van.position;
    const side = game.collision.clearDistance(p.x, p.y + 1.6, p.z, Math.sin(game.van.yaw + 0.5), Math.cos(game.van.yaw + 0.5), 14) > 12 ? 1 : -1;
    this.play({
      loose: true, html: '', look: 'saved', length: 1.7,
      pace: (t) => (t < 1.1 ? 0.3 : lerp(0.3, 1, clamp((t - 1.1) / 0.4))),
      start: () => game.ui.hud.root.classList.add('blank'),
      update: (t) => t > 1.3 && game.ui.hud.root.classList.remove('blank'),
      end: () => game.ui.hud.root.classList.remove('blank'),
      shot: (t) => {
        if (t > 1.25) return null;
        const a = game.van.yaw + side * (0.42 + t * 0.14);
        const eye = new THREE.Vector3(p.x + Math.sin(a) * 11, 0, p.z + Math.cos(a) * 11);
        eye.y = Math.max(p.y + 1.1, game.collision.groundAt(eye.x, eye.z, 1e5) + 0.8);
        return { eye, look: new THREE.Vector3(p.x - Math.sin(game.van.yaw) * 6, p.y + 3.4, p.z - Math.cos(game.van.yaw) * 6), fov: 60, rate: 60 };
      },
    });
  }

  /** It breaks behind the van, in slow motion, and comes to nothing. */
  waveBreaks(race, after, line = null) {
    const { game, card } = this;
    const p = game.van.position;
    this.play({
      loose: true, html: card.saved(line ?? 'The breakwater holds. Now, the flame!', null, 'You outran it!'), look: 'saved', length: 2.6,
      pace: (t) => (t < 1.3 ? 0.3 : lerp(0.3, 1, clamp((t - 1.3) / 0.4))),
      start: () => {
        game.audio.fanfare(2);
        game.ui.hud.root.classList.add('blank');
        game.celebration.confetti(p.x, p.y + 2.5, p.z, 120, game.van.velocity);
      },
      update: (t) => t > 1.8 && game.ui.hud.root.classList.remove('blank'),
      end: () => {
        game.ui.hud.root.classList.remove('blank');
        after();
      },
      shot: (t) => {
        if (t > 1.7) return null;
        const a = game.van.yaw + 0.55 + t * 0.12;
        const eye = new THREE.Vector3(p.x + Math.sin(a) * 10, 0, p.z + Math.cos(a) * 10);
        eye.y = Math.max(p.y + 1.5, game.collision.groundAt(eye.x, eye.z, 1e5) + 0.8);
        return { eye, look: new THREE.Vector3(p.x - Math.sin(game.van.yaw) * 5, p.y + 3, p.z - Math.cos(game.van.yaw) * 5), fov: 58, rate: 60 };
      },
    });
  }

  /** A race well run: the van goes on rolling while the medal turns in the light. */
  medal({ medal, title, line, record }) {
    const { game, card } = this;
    const who = game.mode === 'van' ? game.van : game.body;
    const view = this.around(who.position, who.yaw, game.mode === 'foot' ? 5.2 : 9.5, game.mode === 'foot' ? 1.8 : 2.4, 0);
    const [x, z] = [who.position.x, who.position.z];
    this.play({
      loose: true, html: `${medal ? `<div class="disc m${medal}">${'\u2605'.repeat(medal)}</div>` : ''}${card.saved(line, record, title)}`, look: 'saved medal', length: 3,
      pace: (t) => (t < 1.9 ? 0.25 : lerp(0.25, 1, clamp((t - 1.9) / 0.4))),
      start: () => {
        game.audio.fanfare(Math.max(1, medal));
        game.ui.hud.root.classList.add('blank');
      },
      update: (t) => t > 2.3 && game.ui.hud.root.classList.remove('blank'),
      end: () => game.ui.hud.root.classList.remove('blank'),
      shot: (t) => {
        if (t > 2.1) return null;
        const { eye, look, fov } = view(t);
        const [dx, dz] = [who.position.x - x, who.position.z - z];
        return { eye: eye.add(new THREE.Vector3(dx, 0, dz)), look: look.add(new THREE.Vector3(dx, 0.3, dz)), fov, rate: 60 };
      },
    });
  }

  /** Lanterns deserve the dark: a street lights up at nightfall, whatever the clock says. */
  skyHour(hour) {
    return this.now?.dusk && hour < 19 && hour > 5 ? 19.1 : hour;
  }

  /** A whole region after dark, dressed up because its lamp burns again. */
  regionLit({ name, spot, news, title = `${name} lights up`, length = 4.6 }) {
    const { game, card } = this;
    const y = game.field.sample(spot.x, spot.z);
    const from = spot.turn + 0.5;
    this.play({
      html: card.region(title, news), look: 'low', length, dusk: true,
      start: () => {
        game.celebration.releaseLanterns(game.field, spot.x, spot.z, 45, 1.5);
        game.audio.cheer();
        game.audio.fanfare(2);
      },
      shot: (t) => {
        const a = from + t * 0.1;
        const [x, z] = [spot.x + Math.sin(a) * 34, spot.z + Math.cos(a) * 34];
        return { eye: new THREE.Vector3(x, Math.max(y + 13, game.field.sample(x, z) + 5), z), look: new THREE.Vector3(spot.x, y + 3.5, spot.z), fov: 56, rate: 60 };
      },
    });
  }
}
