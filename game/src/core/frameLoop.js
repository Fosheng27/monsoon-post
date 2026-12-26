// One frame: who moves, in which order, and what stands still while a panel or a scene is open.
import { worldUniforms } from './materials.js';
import { nextStep } from '../quests/nextStep.js';

export class FrameLoop {
  constructor(game) {
    this.game = game;
  }

  frame(rawDt) {
    const { game } = this;
    const dt = Math.min(rawDt, 0.05);
    game.time += dt;
    worldUniforms.uTime.value += dt;
    game.picture.watch(rawDt);
    if (game.playing) game.shortcuts.read();
    if (!game.ui.menus.isPaused) {
      game.moments.update(dt);
      game.advance(dt * game.moments.pace);
    }
    game.input.endFrame();
    game.picture.draw();
  }

  advance(dt) {
    const { game } = this;
    const { player, van, boat } = game;
    const control = game.playing && !game.busy ? game.input : null;
    const stopped = game.ui.map.isOpen;
    const step = stopped ? 0 : dt;
    if (game.playing && !game.moments.busy && !game.ui.album.isOpen) game.season.passTime(step);
    if (step > 0) {
      game.van.weatherSlick = game.weather.wet * (game.front.covers(van.position) ? 1.5 : 1);
      van.power = game.enginePower * (1 - (game.post.load ?? 0) * 0.13);
      van.update(step, game.mode === 'van' ? game.moments.driver(control) : null, game.day.night);
      boat.update(step, game.mode === 'boat' ? control : null);
      player.inHands = this.nearCounter(9);
      if (game.mode === 'foot' && game.sides.flying) player.airTime = 1;
      else if (game.mode === 'foot') player.update(step, control, game.chase.yaw, game.time);
      else player.sitIn(game.ride, game.ride.seat, step, game.time);
      if (player.showOff) player.standAt(player.showOff, this.standFacing(player.showOff), step, game.time);
      game.trials.update(step);
      game.traffic.update(step, van, game.body.position, game.gang.active ? game.gang.crew : []);
      game.islanders.update(step, game.time, game.body.position, van);
      game.travel.update(step);
      game.dust.update(step, game);
    }
    game.lights.update(dt);
    game.celebration.update(step, game.weather.now.wind, game.camera.position);
    if (game.playing) {
      if (control) game.interactions.update(control);
      if (!game.moments.busy) game.post.update(step);
      game.post.frameTalk();
      if (step > 0 && !game.busy) {
        game.stunts.update(step, control);
        game.gang.update(step);
        game.stars.update(step);
        game.lampRuns.update(step);
      }
      if (step > 0 && (!game.busy || game.moments.busy)) game.storm.update(step);
      if (step > 0 && !game.busy) {
        game.stormDriving.update(step);
        game.sides.update(step);
      }
      if (step > 0 && !game.busy) {
        game.stamps.update(step);
        game.roadside.update(step);
      }
      game.rewards.update(step);
      game.fame.update(step);
      if (game.ui.album.isOpen) game.ui.album.update();
      if (step > 0) game.surprises.update(step);
      game.discoveries.update(game);
      game.navigation.update(dt);
      game.routes.update();
      game.firstRound.update();
      game.step = (game.sides.flying ? game.sides.spout.step : game.storm.active ? game.storm.step : game.gang.active ? game.gang.step : game.lampRuns.run ? { id: 'run', text: 'Race through the lantern gates! Hold [Shift] to boost' } : game.firstRound.instruction ?? game.roadside.step) ?? nextStep(game);
      if (control) game.hints.update(dt);
      game.ui.hud.update(dt, game);
      game.hints.keysFor(game.sides.flying ? 'flight' : game.mode);
      game.navigation.greetRegion();
    } else game.navigation.guide.hide();
    game.letters.update(step, game.playing && game.mode !== 'foot' && step > 0);
    game.van.effects.update(step, game.playing && game.mode === 'van');
    game.chase.boost += ((game.ride.boosting && game.mode !== 'foot' ? 1 : 0) - game.chase.boost) * Math.min(1, dt * 5);
    game.world.floats.update(game, game.time);
    const mode = game.mode === 'foot' && player.state === 'glide' ? 'glide' : game.storm.active && game.mode === 'van' ? 'storm' : game.mode;
    game.chase.update(dt, control, { mode, position: game.body.position, heading: game.body.yaw, speed: game.body.speed, van: game.mode === 'van' ? null : van.position, room: game.storm.room });
    game.player.model.root.visible = game.mode !== 'foot' || !game.chase.crowded;
    game.scenery.update(dt);
    game.audio.update(dt, game);
  }

  /** In a moment of glory the courier faces whoever is looking. */
  standFacing({ x, z }) {
    const { game } = this;
    return Math.atan2(game.camera.position.x - x, game.camera.position.z - z);
  }

  nearCounter(reach) {
    const { game } = this;
    const p = game.player.position;
    return Object.values(game.world.spots).some((s) => Math.hypot(s.x - p.x, s.z - p.z) < reach);
  }
}
