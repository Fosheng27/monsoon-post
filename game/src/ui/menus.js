// The title page and the pause menu: start, continue, volume, picture quality and the list of keys.
import { changeSetting } from '../core/settings.js';

const KEYS = [['W A S D', 'walk, drive, steer'], ['Mouse', 'look around'], ['Shift', 'boost in the van, run on foot'], ['Space', 'drift in the van, jump on foot'], ['E', 'talk, enter, relight'], ['Tab', 'next task'], ['M', 'chart'], ['V', 'call the van'], ['H', 'horn: gulls hate it'], ['G', 'garage: paint, horn, hat'], ['B', 'stamp book'], ['T', 'show the hint again'], ['C', 'camera behind'], ['U', 'fewer panels'], ['Esc', 'pause']];

export class Menus {
  constructor(parent, game) {
    this.game = game;
    this.title = this.panel(parent, 'title');
    this.pause = this.panel(parent, 'pause hidden');
    this.isPaused = false;
  }

  panel(parent, name) {
    const s = document.createElement('section');
    s.className = `menu ${name}`;
    parent.append(s);
    return s;
  }

  keyTable() {
    return `<dl class="keys">${KEYS.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl>`;
  }

  showTitle(saved, onStart) {
    this.title.innerHTML = `<div class="masthead"><h1>Monsoon<br>Post</h1><p>Seven dark lighthouses. Fourteen parcels. One very fast little van, and a gang of gulls who want your mail.</p>
      <nav>${saved ? `<button data-go="continue">Continue, day ${saved.day}</button>` : ''}<button data-go="new">${saved ? 'New season' : 'Start the round'}</button></nav></div>${this.keyTable()}`;
    this.title.querySelectorAll('button').forEach((b) => (b.onclick = () => {
      this.title.classList.add('hidden');
      onStart(b.dataset.go === 'continue');
    }));
  }

  togglePause(on = !this.isPaused) {
    this.isPaused = on;
    this.pause.classList.toggle('hidden', !on);
    this.game.ui.hud.hide(on);
    if (!on) {
      this.game.input.grab();
      return;
    }
    const { game } = this;
    game.input.release();
    game.save();
    this.pause.innerHTML = `<div class="masthead airmail"><h2>Tea break</h2>
      <label>Sound <input type="range" min="0" max="1" step="0.05" value="${game.settings.volume}" data-set="volume"></label>
      <label>Music <input type="range" min="0" max="1" step="0.05" value="${game.settings.music}" data-set="music"></label>
      <label>Mouse speed <input type="range" min="0.3" max="2.5" step="0.1" value="${game.settings.mouse}" data-set="mouse"></label>
      <label>Picture <select data-set="quality">${['low', 'medium', 'high'].map((q) => `<option ${q === game.settings.quality ? 'selected' : ''}>${q}</option>`).join('')}</select></label>
      <label>Panels <select data-set="panels">${['all', 'few'].map((q) => `<option ${q === game.settings.panels ? 'selected' : ''}>${q}</option>`).join('')}</select></label>
      <nav><button data-act="back">Back to the road</button></nav><nav><button class="plain" data-act="lesson">${game.firstRound.active ? 'Skip the first lesson' : 'Show the first lesson again'}</button></nav><p>Your round is saved.</p></div>${this.keyTable()}`;
    this.pause.querySelectorAll('[data-set]').forEach((field) => (field.oninput = () => changeSetting(game, field.dataset.set, field.type === 'range' ? Number(field.value) : field.value)));
    this.pause.querySelector('[data-act=back]').onclick = () => this.togglePause(false);
    this.pause.querySelector('[data-act=lesson]').onclick = () => {
      if (game.firstRound.active) game.firstRound.skip();
      else game.firstRound.restart();
      game.save();
      this.togglePause(false);
    };
  }
}
