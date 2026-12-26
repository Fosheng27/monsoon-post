// What stands between a courier and a lit lamp: one short test of hands at every lighthouse. Three tries, and then it lights anyway.
import * as THREE from '../../vendor/three.module.min.js';
import { clamp } from '../core/mathTools.js';
import { posePerson } from '../actors/personPose.js';
import { TrialPanel } from '../ui/trialPanel.js';
import { FlameWalk } from './trials/flameWalk.js';
import { FrogChoir } from './trials/frogChoir.js';
import { GullNest } from './trials/gullNest.js';
import { KiteClimb } from './trials/kiteClimb.js';
import { LampGears } from './trials/lampGears.js';
import { ReefRun } from './trials/reefRun.js';

const TRIALS = { tallow: FlameWalk, cloudhook: KiteClimb, reedwick: FrogChoir, brasshand: LampGears, gulltooth: GullNest, farewell: ReefRun };
const TRIES = 3;
const MEDALS = ['', 'Bronze', 'Silver', 'Gold'];

export class LampTrials {
  constructor(game, uiRoot) {
    this.game = game;
    this.panel = new TrialPanel(uiRoot);
    this.trial = null;
    this.leftAt = -999;
  }

  get active() {
    return !!this.trial;
  }

  /** What the keeper of a lit lamp offers: the same test again, now for a medal. */
  replays(light) {
    if (!TRIALS[light.id]) return [];
    const medal = this.game.journey.sides[`trial-${light.id}`]?.medal ?? 0;
    return [{ label: 'Play the lamp trial again', note: medal ? `Your medal: ${MEDALS[medal]}` : 'First try wins gold, second silver, third bronze', pick: () => this.begin(light, true) }];
  }

  /** Called at the door: straight to the lamp when there is nothing to prove. */
  begin(light, again = false) {
    const { game } = this;
    const reason = !again && game.lights.obstacle(light);
    this.again = again;
    const Trial = TRIALS[light.id];
    if (reason || !Trial || game.gang.active) return game.lights.relight(light);
    this.light = light;
    this.tower = game.lighthouses.byId(light.id);
    this.group = new THREE.Group();
    game.scene.add(this.group);
    this.fails = 0;
    this.trial = new Trial(this);
    this.phase = 'ready';
    this.time = 0;
    game.input.pressed.clear();
    game.ui.hud.root.classList.add('blank');
    game.ui.hud.hide(true);
    // Nothing may be parked between the courier and the door.
    const { van } = game;
    this.van = Math.hypot(van.position.x - light.x, van.position.z - light.z) < 34;
    if (this.van) van.model.visible = false;
    this.trial.start();
    this.panel.open(this.trial, light.name);
    game.audio.burst(600, 0.9, 0.2, 'bandpass');
  }

  /** Metres to the right and metres out from the tower, as seen by someone walking up to its door. */
  at(right, out) {
    const { x, z } = this.tower.spec;
    const [sin, cos] = [Math.sin(this.tower.facing), Math.cos(this.tower.facing)];
    const px = x + sin * out + cos * right;
    const pz = z + cos * out - sin * right;
    return new THREE.Vector3(px, Math.max(this.game.field.sample(px, pz), 0.15), pz);
  }

  get towardDoor() {
    return this.tower.facing + Math.PI;
  }

  /** Puts the courier somewhere for the length of the trial; the real one waits at the door. */
  pose(dt, spot, yaw, how) {
    const { model, kite } = this.game.player;
    posePerson(model, dt, { time: this.game.time, ...how });
    kite.visible = how.state === 'glide';
    model.root.visible = true;
    model.root.position.copy(spot);
    model.root.rotation.set(how.pitch ?? 0, yaw, how.roll ?? 0, 'YXZ');
  }

  update(dt) {
    const { trial, game } = this;
    if (!trial) return;
    const { input } = game;
    this.time += dt;
    if (input.hit('Escape')) return this.leave();
    if (this.phase === 'ready' && this.time > 0.5 && this.anyKey(input)) this.go();
    else if (this.phase === 'play') this.play(dt, input);
    else if (this.phase === 'won' && this.time > 1.1) return this.finish(true);
    else if (this.phase === 'lost' && this.time > 1.3) this.afterLoss(input);
    trial.show(dt, this.phase === 'play');
    game.chase.hold(trial.shot(game.time));
    this.panel.update(trial, this.phase);
  }

  anyKey(input) {
    return input.pressed.size > 0;
  }

  go() {
    this.phase = 'play';
    this.time = 0;
    this.game.input.pressed.clear();
    this.panel.say('');
  }

  play(dt, input) {
    const { game } = this;
    const outcome = this.trial.play(dt, input);
    if (!outcome) return;
    this.phase = outcome;
    this.time = 0;
    if (outcome === 'won') {
      game.audio.fanfare(1);
      game.player.cheerTime = 2;
      this.panel.say(this.trial.cheer ?? 'Done!', 'good');
      return;
    }
    this.fails++;
    if (this.again && this.fails >= TRIES) this.fails = TRIES;
    game.audio.thud(7);
    this.panel.say(this.trial.sorry ?? 'So close!', 'bad');
  }

  /** The next try begins by itself; after the third, the lamp may be lit without it. */
  afterLoss(input) {
    if (this.fails < TRIES) {
      this.trial.start();
      return this.go();
    }
    this.panel.offerSkip();
    if (input.hit('KeyX')) this.finish(false);
    else if (input.hit('KeyE') || input.hit('Space')) {
      this.trial.start();
      this.go();
    }
  }

  clear() {
    const { game } = this;
    if (!this.trial) return;
    this.trial.end?.();
    this.trial = null;
    game.scene.remove(this.group);
    this.group.traverse((o) => {
      o.geometry?.dispose?.();
      if (o.material && o.material.map && o.userData.own) o.material.map.dispose();
    });
    if (this.van) game.van.model.visible = true;
    game.player.kite.visible = false;
    game.chase.hold(null);
    game.ui.hud.root.classList.remove('blank');
    game.ui.hud.hide(false);
    game.input.pressed.clear();
    this.panel.close();
  }

  leave() {
    this.clear();
    this.leftAt = performance.now();
    this.game.ui.hud.toast('The lamp will wait. Press E at the door to try again');
  }

  finish(proud) {
    const { light, game } = this;
    const { again } = this;
    this.clear();
    if (again) return proud && this.award(light);
    if (proud) {
      game.journey.tally.trials = clamp((game.journey.tally.trials ?? 0) + 1, 0, 99);
      game.rewards.add(this.fails ? 60 : 100, this.fails ? 'lamp trial' : 'lamp trial, first try');
    }
    game.lights.relight(light);
  }

  award(light) {
    const { game } = this;
    const { sides } = game.journey;
    const id = `trial-${light.id}`;
    const medal = Math.max(1, TRIES - this.fails);
    const before = sides[id]?.medal ?? 0;
    sides[id] = { medal: Math.max(medal, before) };
    if (medal > before) game.rewards.add(30 * (medal - before), 'trial medal');
    game.moments.medal({ medal, title: `${MEDALS[medal]}!`, line: `${light.name}: ${['first', 'second', 'third'][Math.min(this.fails, 2)]} try.`, record: null });
    game.save();
  }
}
