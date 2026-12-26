// The album: the garage, where you choose what you have earned, and the stamp book, where every good day is kept.
import { GADGETS, LADDER, WARDROBE } from '../quests/rewards.js';
import { STAMPS } from '../quests/stampBook.js';

const TITLES = { paint: 'Paint', horn: 'Horn', trail: 'Boost trail', hat: 'Hat' };
/** What is not won by reputation, and where it is. */
const WON_AT = { letters: 'medal at the Spout', bubbles: 'medal at the Sluice Run' };
const SWATCH = {
  persimmon: '#ee5a36', lagoon: '#12a99b', night: '#2a3a8c', gold: '#ffc02e', flame: 'linear-gradient(90deg,#6fb7ff,#ff8a2e,#ffd45e)', confetti: 'repeating-linear-gradient(70deg,#ff6fae 0 7px,#ffd45e 7px 14px,#7fd6c2 14px 21px)', rainbow: 'linear-gradient(90deg,#ff5a5a,#ffd45e,#5fd68a,#4aa3ff,#b06bff)',
};
const ART = {
  letter: ['#2f6fa3', '<path d="M9 16h30v19H9z" fill="#fff6e4"/><path d="M9 16l15 12 15-12" fill="none" stroke="#d8432f" stroke-width="3"/>'],
  star: ['#d8432f', '<path d="M24 8l5 11 12 1-9 8 3 12-11-6-11 6 3-12-9-8 12-1z" fill="#ffd45e"/>'],
  gull: ['#6a55b8', '<circle cx="22" cy="25" r="12" fill="#fff"/><path d="M30 22l13 4-13 5z" fill="#ff9d2e"/><circle cx="26" cy="20" r="3" fill="#1d2f45"/><path d="M14 13l4 4M20 9l1 5" stroke="#fff" stroke-width="3"/>'],
  house: ['#e08a1e', '<path d="M10 24l14-13 14 13z" fill="#a8432f"/><path d="M13 24h22v14H13z" fill="#fff6e4"/><path d="M21 29h6v9h-6z" fill="#2b8f8a"/>'],
  ramp: ['#1fae9f', '<path d="M8 38h26V20z" fill="#fff1d2"/><path d="M14 38v-4l6-4v8zM26 38V26l6-4v16z" fill="#d8432f"/><path d="M34 14l8-5-2 9z" fill="#ffd45e"/>'],
  lamp: ['#23304f', '<path d="M20 38l2-20h6l2 20z" fill="#fff6e4"/><path d="M21 13h8v5h-8z" fill="#ffd45e"/><path d="M29 14l13-5v10zM21 14L8 9v10z" fill="#ffd45e" opacity=".65"/><path d="M21 25h8l1 5h-10z" fill="#d8432f"/>'],
  wheel: ['#4f6a45', '<circle cx="24" cy="24" r="14" fill="#26262b"/><circle cx="24" cy="24" r="7" fill="#fff1d2"/><path d="M6 38h12M8 33h7" stroke="#fff6e4" stroke-width="3"/>'],
  flame: ['#1d2f45', '<path d="M24 7c4 8 11 11 11 20a11 11 0 0 1-22 0c0-5 3-7 4-11 3 2 4 4 4 6 3-4 4-9 3-15z" fill="#ff8a2e"/><path d="M24 24c3 4 5 5 5 9a5 5 0 0 1-10 0c0-4 3-5 5-9z" fill="#ffd45e"/>'],
  gate: ['#b8437c', '<path d="M10 40V10M38 40V10" stroke="#fff6e4" stroke-width="4"/><path d="M10 11q14 10 28 0v8q-14 8-28 0z" fill="#ffd45e"/>'],
  shell: ['#3f8fa6', '<path d="M24 38L9 22a15 13 0 0 1 30 0z" fill="#ffd9c4"/><path d="M24 38V12M24 38L15 14M24 38l9-24" stroke="#e5806c" stroke-width="2"/>'],
  wave: ['#174f7c', '<path d="M4 38c6 0 6-22 20-24 9-1 14 6 13 11-3-4-9-4-10 1 0 6 6 9 17 12z" fill="#8fe0ea"/><path d="M24 14c9-1 14 6 13 11-3-4-9-4-10 1" fill="none" stroke="#fff" stroke-width="3"/>'],
};

export class Album {
  constructor(parent, game) {
    this.game = game;
    this.root = document.createElement('section');
    this.root.className = 'album airmail hidden';
    parent.append(this.root);
    this.root.addEventListener('click', (e) => this.click(e.target.closest('button')));
    this.page = null;
  }

  get isOpen() {
    return !!this.page;
  }

  toggle(page) {
    if (this.page === page) return this.close();
    const { game } = this;
    game.ui.hud.root.classList.add('blank');
    this.page = page;
    game.input.release();
    this.draw();
    if (page === 'garage') {
      const shot = game.moments.heroShot();
      this.since = game.time;
      this.view = () => shot((game.time - this.since) * 0.5);
    } else this.leaveShot();
  }

  leaveShot() {
    if (!this.view) return;
    this.view = null;
    this.game.moments.standDown();
    this.game.chase.hold(null);
  }

  close() {
    const { game } = this;
    this.leaveShot();
    this.page = null;
    this.root.classList.add('hidden');
    game.ui.hud.root.classList.remove('blank');
    game.stamps.fresh.clear();
    game.input.pressed.clear();
    game.input.grab();
  }

  update() {
    if (this.view) this.game.chase.hold(this.view());
  }

  click(button) {
    if (!button) return;
    const { act, page, kind, id } = button.dataset;
    if (act === 'close') return this.close();
    if (page && page !== this.page) return this.toggle(page);
    if (!kind) return;
    const { game } = this;
    game.rewards.wear(kind, id);
    if (kind === 'horn') game.audio.horn(id);
    else game.audio.chime('tick');
    if (kind === 'trail') game.van.effects.showOff = 1.6;
    game.save();
    this.draw();
  }

  draw() {
    const top = (title) => `<header><h2>${title}</h2><button data-page="garage" class="${this.page === 'garage' ? 'now' : ''}">Garage <kbd>G</kbd></button><button data-page="book" class="${this.page === 'book' ? 'now' : ''}">Stamps <kbd>B</kbd></button><button data-act="close">Close <kbd>Esc</kbd></button></header>`;
    this.root.className = `album airmail ${this.page}`;
    this.root.innerHTML = this.page === 'garage' ? top('Garage') + this.garage() : top('Stamp book') + this.book();
  }

  garage() {
    const { rewards, journey } = this.game;
    const away = (id) => WON_AT[id] ?? `${Math.max(0, LADDER.find((s) => s.id === id).at - journey.rep)} to go`;
    const rows = Object.entries(WARDROBE).map(([kind, list]) => `<h3>${TITLES[kind]}</h3><div class="row">${list.map(([id, name, needs]) => {
      const open = !needs || rewards.has(needs);
      const look = SWATCH[id] ? `<i class="swatch" style="background:${SWATCH[id]}"></i>` : '';
      return `<button data-kind="${kind}" data-id="${id}" class="${journey.wear[kind] === id ? 'on' : ''}" ${open ? '' : 'disabled'}>${look}${name}${open ? '' : `<small>${away(needs)}</small>`}</button>`;
    }).join('')}</div>`).join('');
    const tools = GADGETS.map(([id, name, key]) => `<button disabled class="${rewards.has(id) ? 'on' : ''}">${name}<small>${rewards.has(id) ? (key ? `use: ${key}` : 'always on') : away(id)}</small></button>`).join('');
    const { next, left } = rewards.progress;
    return `${rows}<h3>Gadgets</h3><div class="row">${tools}</div><p><b>${rewards.rank}</b>, ${journey.rep.toLocaleString('en')} points. ${next ? `Next: ${next.title}, ${left} to go.` : 'Nothing left to earn but applause.'}</p>`;
  }

  book() {
    const { journey, stamps } = this.game;
    const cells = STAMPS.map(({ id, art, title, need, have }) => {
      const got = journey.stamps.includes(id);
      const [paper, picture] = ART[art];
      return `<div class="${got ? 'got' : ''} ${stamps.fresh.has(id) ? 'fresh' : ''}"><svg viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="4" fill="${paper}"/>${picture}</svg>${title}${got || need < 2 ? '' : `<em>${Math.min(need, have(journey)).toLocaleString('en')}/${need.toLocaleString('en')}</em>`}</div>`;
    }).join('');
    const next = stamps.nearest();
    const best = journey.records;
    return `<div class="stamps">${cells}</div><p><b>${journey.stamps.length} of ${STAMPS.length}</b>${next ? `. Closest: ${next.title}` : ''}${best.score ? `. Best delivery ${best.score.toLocaleString('en')} points` : ''}${best.pace ? `, fastest round ${best.pace} km/h` : ''}${best.catch ? `, fastest catch ${best.catch.toFixed(1)} s` : ''}</p>`;
  }
}
