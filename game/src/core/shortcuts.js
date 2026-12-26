// Keys that work anywhere: chart, garage, stamp book, pause, horn, help, a calmer screen, calling the van, and the spring under it.
import { changeSetting } from './settings.js';

export class Shortcuts {
  constructor(game) {
    this.game = game;
    this.hopAgain = 0;
  }

  read() {
    const { game } = this;
    const { input, ui } = game;
    if (game.moments.busy || game.trials.active || ui.routes.isOpen) return;
    if (ui.album.isOpen) {
      if (input.hit('Escape')) ui.album.close();
      else if (input.hit('KeyG')) ui.album.toggle('garage');
      else if (input.hit('KeyB')) ui.album.toggle('book');
      return;
    }
    if (input.hit('KeyM') && !ui.dialog.isOpen && !ui.menus.isPaused && !game.lights.scene && !game.surprises.lookouts.looking) ui.map.toggle();
    else if (input.hit('Escape')) {
      if (ui.map.isOpen) ui.map.toggle(false);
      else if (!ui.dialog.isOpen && !game.lights.scene && !game.surprises.lookouts.looking) ui.menus.togglePause();
    }
    if (game.busy) return;
    if (input.hit('Tab')) game.navigation.cycle();
    if (input.hit('KeyT')) game.hints.show();
    if (input.hit('KeyV') && !game.sides.flying) game.travel.callVan();
    if (input.hit('KeyH') && game.mode !== 'foot') {
      game.audio.horn(game.mode === 'van' ? game.journey.wear.horn : 'classic');
      game.surprises.honk();
    }
    if (input.hit('KeyG')) game.ui.album.toggle('garage');
    if (input.hit('KeyB')) game.ui.album.toggle('book');
    if (input.hit('KeyF')) this.hop();
    if (input.hit('KeyU')) changeSetting(game, 'panels', game.settings.panels === 'few' ? 'all' : 'few');
  }

  /** The spring under the van. */
  hop() {
    const { game } = this;
    if (game.mode !== 'van' || !game.rewards.has('runner') || game.time < this.hopAgain || !game.van.hop()) return;
    this.hopAgain = game.time + 1.4;
    game.van.hopped = true;
    game.audio.leap();
    game.dust.land(game.van.position);
  }
}
