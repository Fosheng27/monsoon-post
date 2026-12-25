// Small unplanned things along the way. Each is optional, takes a minute or less, and pays once.
import { clamp } from '../core/mathTools.js';
import { GoatJam } from './surpriseGoats.js';
import { HatHunt } from './surpriseHat.js';
import { Lookouts } from './surpriseLookouts.js';
import { MailDash } from './surpriseRace.js';
import { SeaEscort, SunShower } from './surpriseWeatherAndSea.js';

export class Surprises {
  constructor(game) {
    this.game = game;
    this.goats = new GoatJam(game, this);
    this.race = new MailDash(game, this);
    this.hat = new HatHunt(game, this);
    this.lookouts = new Lookouts(game, this);
    this.sea = new SeaEscort(game, this);
    this.shower = new SunShower(game, this);
    this.all = [this.goats, this.race, this.hat, this.lookouts, this.sea, this.shower];
  }

  isDone(id) {
    return this.game.journey.surprises.includes(id);
  }

  /** Pay out, once. */
  finish(id, coins, title, text) {
    const { game } = this;
    if (this.isDone(id)) return false;
    game.journey.surprises.push(id);
    game.journey.coins += coins;
    game.rewards.add(60, 'surprise');
    game.audio.chime('discover');
    game.ui.hud.banner(title, `${text}  (+${coins} coins)`);
    const p = game.body.position;
    const riding = game.mode !== 'foot';
    game.celebration.confetti(p.x, p.y + (riding ? 3 : 2), p.z, 40, riding ? game.body.velocity : null);
    game.save();
    return true;
  }

  /** True while the first round is being taught: the roads stay quiet until then. */
  get quiet() {
    return !this.game.journey.lesson.over || this.game.storm.active;
  }

  reset() {
    for (const s of this.all) s.reset?.();
  }

  /** Things the E key could do here: [distance, reach, label, run]. */
  options() {
    return this.quiet ? [] : this.all.flatMap((s) => s.options?.() ?? []);
  }

  honk() {
    this.game.gang.honk();
    if (!this.quiet) this.goats.honk();
  }

  update(dt) {
    for (const s of this.all) {
      s.update(dt);
      // A sign for the distance: it shrinks as you arrive, so it never fills the view.
      s.mark?.scale.setScalar(clamp(s.mark.position.distanceTo(this.game.camera.position) / 13, 0.28, 1.5));
    }
  }
}
