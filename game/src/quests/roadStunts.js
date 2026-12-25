// The art of arriving stylishly: drifts, jumps and near misses build a combo, and every one of them feeds the boost.
import { clamp } from '../core/mathTools.js';

/** Seconds a combo waits for the next trick. */
const PATIENCE = 2.6;
const BURN = 0.34;
const DRIFT_ANGLE = 0.24;

export class RoadStunts {
  constructor(game) {
    this.game = game;
    this.reset();
  }

  reset() {
    this.boost = 0.5;
    this.combo = { points: 0, count: 0, wait: 0 };
    this.drift = { time: 0, off: 0, points: 0 };
    this.air = 0;
    this.shy = 0;
    this.passing = new Map();
    this.game.van.boosting = false;
    this.game.ui?.hud.combo(null);
  }

  /** A reward: a bigger tank. */
  get tank() {
    return this.game.rewards?.has('tank') ? 1.5 : 1;
  }

  fill(amount) {
    this.boost = Math.min(this.tank, this.boost + amount);
  }

  /** One trick done: name it, count it, and keep the combo breathing. */
  trick(name, points, boost = 0.16) {
    const { combo, game } = this;
    combo.points += Math.round(points);
    combo.count++;
    combo.wait = PATIENCE;
    this.fill(boost);
    game.stamps.count(name);
    game.audio.trick(combo.count);
    game.ui.hud.combo({ name, ...combo });
  }

  /** A loose letter through the window: a little fuel, and the combo lives on. */
  letter(nth) {
    const { combo, game } = this;
    combo.points += 20;
    combo.count = Math.max(1, combo.count);
    combo.wait = PATIENCE;
    this.fill(0.035);
    game.audio.trick(nth);
    game.ui.hud.combo({ name: `Letter ${nth}`, ...combo });
  }

  bank() {
    const { combo, game } = this;
    if (!combo.count) return;
    const total = combo.points * combo.count;
    game.journey.style += total;
    game.journey.bestCombo = Math.max(game.journey.bestCombo, total);
    game.stars.addStyle(total);
    if (total >= 300) game.stamps.count('combo300');
    game.rewards.add(Math.min(40, Math.round(total / 40)));
    this.fill(Math.min(0.3, combo.count * 0.05));
    game.ui.hud.combo({ banked: total });
    this.combo = { points: 0, count: 0, wait: 0 };
  }

  /** A real crash costs the combo, never anything else. */
  crash(force) {
    this.shy = 0.6;
    if (force < 5.5 || !this.combo.count) return;
    this.combo = { points: 0, count: 0, wait: 0 };
    this.game.ui.hud.combo({ lost: true });
  }

  update(dt, input) {
    const { game } = this;
    const { van } = game;
    const driving = game.mode === 'van';
    if (driving) game.stamps.topSpeed(van.speed * 3.6);
    this.shy = Math.max(0, this.shy - dt);
    this.burn(dt, game.mode === 'foot' ? null : input, driving ? van : game.boat);
    if (driving && input) {
      this.watchDrift(dt);
      this.watchAir(dt);
      this.watchShortcuts();
      if (this.shy <= 0) this.watchNearMisses();
    }
    const busy = this.drift.time > 0.35 || !van.grounded;
    if (this.combo.count && !busy) {
      this.combo.wait -= dt;
      if (this.combo.wait <= 0) this.bank();
    }
    game.ui.hud.boost(game.mode !== 'foot', this.boost, this.tank, van.boosting || game.boat.boosting);
  }

  burn(dt, input, ride) {
    const { van, boat, journey, audio } = this.game;
    if (ride !== van) van.boosting = false;
    if (ride !== boat) boat.boosting = false;
    const held = !!input && (input.held.has('ShiftLeft') || input.held.has('ShiftRight'));
    const on = held && this.boost > (ride.boosting ? 0 : 0.06) && input.drive >= 0;
    if (on && !ride.boosting) {
      audio.boost();
      this.game.chase.shake = 0.5;
    }
    if (held && input.hit('ShiftLeft') && !on && this.boost <= 0.06) this.game.ui.hud.combo({ empty: true });
    ride.boosting = on;
    if (on) {
      this.boost = Math.max(0, this.boost - BURN * dt);
      this.burnt = (this.burnt ?? 0) + dt;
      if (this.burnt > 1) journey.lesson.boosted = true;
    } else if (this.game.gang.chasing) this.fill(dt * 0.05);
    else if (ride.speed > 13) this.fill(dt * (ride === boat ? 0.06 : 0.02));
  }

  watchDrift(dt) {
    const { van } = this.game;
    const { drift } = this;
    const sliding = van.grounded && van.speed > 7 && van.slipAngle > DRIFT_ANGLE;
    if (sliding) {
      drift.time += dt;
      drift.off = 0;
      drift.points += dt * (90 + van.slipAngle * 130);
      if (drift.time > 0.35) {
        this.fill(dt * 0.24);
        this.game.ui.hud.combo({ name: 'Drift', live: Math.round(drift.points), ...this.combo });
      }
      return;
    }
    if (!drift.time) return;
    drift.off += dt;
    if (drift.off < 0.22) return;
    if (drift.time > 0.45) this.trick(drift.time > 1.8 ? 'Long drift' : 'Drift', drift.points, 0.05);
    this.drift = { time: 0, off: 0, points: 0 };
  }

  watchAir(dt) {
    const { van, journey } = this.game;
    if (!van.grounded) {
      this.air += dt;
      return;
    }
    if (this.air > 0.42 && van.hopped) this.trick('Hop', 40, 0.02);
    else if (this.air > 0.42) {
      this.trick(this.air > 1.05 ? 'Huge air' : this.air > 0.75 ? 'Big air' : 'Jump', 90 + this.air * 190, 0.14 + this.air * 0.14);
      if (van.leapt) journey.lesson.jumped = true;
    }
    this.air = 0;
    van.leapt = van.hopped = false;
  }

  /** Halfway along a track the blue line keeps quiet about. */
  watchShortcuts() {
    const { game } = this;
    if (!this.pointed && !game.journey.cuts.length && !game.firstRound.active && !game.gang.active && !game.storm.active) {
      const { x, z } = game.van.position;
      const ends = game.roads.roads.filter((r) => r.cut).flatMap((r) => [r.points[0], r.points.at(-1)]);
      if (ends.some((e) => Math.hypot(e.x - x, e.z - z) < 75)) {
        this.pointed = true;
        game.ui.hud.toast('Yellow arrows ahead: a dirt shortcut the blue line will not tell you about', 'good');
      }
    }
    const { p, road, index } = game.roads.nearest(game.van.position.x, game.van.position.z) ?? {};
    if (!road?.cut || Math.hypot(p.x - game.van.position.x, p.z - game.van.position.z) > 6) return void (this.onCut = null);
    const middle = Math.abs(index / road.points.length - 0.5) < 0.2;
    if (!middle || this.onCut === road) return;
    this.onCut = road;
    this.trick('Shortcut', 200, 0.3);
    if (game.journey.cuts.includes(road.id)) return;
    game.journey.cuts.push(road.id);
    game.journey.coins += 15;
    game.rewards.add(40, 'shortcut');
    game.ui.hud.banner(road.id, `A shortcut worth knowing. ${game.journey.cuts.length} of 3 found (+15 coins)`);
  }

  /** Close to something hard, fast, and out the other side untouched. */
  watchNearMisses() {
    const { game } = this;
    const { van, collision } = game;
    const p = van.position;
    if (Math.abs(van.speed) < 13) return void this.passing.clear();
    const look = (key, x, z, gap, name, points) => {
      const seen = this.passing.get(key);
      if (gap < 1.25 && !seen) this.passing.set(key, { name, points, x, z });
    };
    if (!game.traffic.parked) for (const t of game.traffic.trucks) look(t, t.x, t.z, Math.hypot(t.x - p.x, t.z - p.z) - 2.7, 'Near miss', 150);
    if (van.grounded) for (const s of collision.near(collision.solids, p.x, p.z)) {
      if (s.r === undefined || s.r > 2.5 || s.top < p.y + 0.4 || s.bottom > p.y + 1) continue;
      look(s, s.x, s.z, Math.hypot(s.x - p.x, s.z - p.z) - s.r - 1.05, 'Close shave', 80);
    }
    for (const [key, seen] of this.passing) {
      const [x, z] = [key.x ?? seen.x, key.z ?? seen.z];
      const ahead = (x - p.x) * Math.sin(van.yaw) + (z - p.z) * Math.cos(van.yaw);
      if (ahead > -1.6) continue;
      this.passing.delete(key);
      if (this.lastShave > game.time - 1.1) continue;
      this.lastShave = game.time;
      this.trick(seen.name, seen.points + clamp((van.speed - 15) / 20) * 100, 0.2);
    }
  }
}
