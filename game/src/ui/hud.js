// What you see while moving: the task card, compass, clock, speed, purse, prompts and postcards of news.
import { wrapAngle } from '../core/mathTools.js';
import { bagSize, daysLeft } from '../quests/journey.js';
import { jobById } from '../quests/deliveryJobs.js';
import { LANDMARKS, LIGHTHOUSES, REGIONS } from '../world/regions.js';
import { PARCEL_COLORS } from '../actors/vanModel.js';
import { drawIcon } from './mapPainter.js';
import { withKeyCaps } from './keyCaps.js';
import { MiniMap } from './miniMap.js';
import { RankBar } from './rankBar.js';
import { HorizonNames } from './horizonNames.js';
import { PlaceMarker } from './placeMarker.js';
import { DISCOVERIES } from '../quests/discoveries.js';
import { STAMPS } from '../quests/stampBook.js';

const metres = (d) => (d > 950 ? `${(d / 1000).toFixed(1)} km` : `${d < 20 ? Math.round(d) : Math.round(d / 10) * 10} m`);

export class Hud {
  constructor(parent, chart) {
    this.root = document.createElement('div');
    this.root.className = 'hud hidden';
    this.root.innerHTML = `
      <section class="task airmail"><header><b class="title"></b><em class="distance"></em></header><p class="next"></p><p class="detail"></p><p class="goals"><span></span><span></span><span></span></p><div class="meter"><i></i></div><footer class="lesson"><span class="ticked"></span><small></small><i></i></footer><footer class="lesson errand"><span class="ticked"></span><small></small><i></i></footer></section>
      <canvas class="compass" width="960" height="112"></canvas>
      <section class="clock"><div><b class="time"></b><span class="weather"></span></div><div class="season"><span></span><i><b></b></i></div></section>
      <section class="chip"><b></b><span></span></section>
      <section class="storm"><div class="mirror"></div><p><b></b><i><u></u><s></s></i></p></section><div class="wash"></div>
      <section class="combo"><b></b><span></span></section>
      <section class="boost"><kbd>Shift</kbd><i><b></b></i></section>
      <section class="purse"><div class="lamps"></div><p><b class="coins"></b> coins <b class="oil"></b> oil <b class="starcount"></b> \u2605</p><p class="counts"></p><div class="bag"></div></section>
      <section class="speed"><b></b><span>km/h</span></section>
      <div class="prompt"><kbd>E</kbd><span></span></div><div class="hint"></div><div class="help"></div><div class="look">Click the picture to look around with the mouse</div>
      <div class="banner"><h2></h2><p></p></div><div class="toasts"></div>`;
    parent.append(this.root);
    this.find = (s) => this.root.querySelector(s);
    this.miniMap = new MiniMap(this.root, chart);
    this.marker = new PlaceMarker(this.root);
    this.horizon = new HorizonNames(this.root);
    this.rank = new RankBar(this.root);
    this.compass = this.find('.compass').getContext('2d');
    this.written = new Map();
    this.timer = 0;
    this.compassTimer = 0;
  }

  /** Only touch the page when the text really changed. */
  write(selector, text) {
    if (this.written.get(selector) === text) return;
    this.written.set(selector, text);
    this.find(selector).textContent = text;
  }

  hide(hidden) {
    this.root.classList.toggle('quiet', hidden);
  }

  show(on) {
    this.root.classList.toggle('hidden', !on);
  }

  /** One at a time, and never over a banner: news can wait a moment, a warning cannot. */
  toast(text, tone = '') {
    const box = this.find('.toasts');
    this.news ??= [];
    const crowded = box.querySelector('div:not(.gone)') || this.find('.banner').classList.contains('on');
    if (tone !== 'warn' && crowded) {
      if (!this.news.includes(text)) this.news.push(text);
      if (this.news.length > 4) this.news.shift();
      clearTimeout(this.newsTimer);
      const next = () => {
        const busy = box.querySelector('div:not(.gone)') || this.find('.banner').classList.contains('on') || this.root.classList.contains('blank');
        if (!busy && this.news.length) this.showToast(this.news.shift(), 'good');
        if (this.news.length) this.newsTimer = setTimeout(next, 500);
      };
      this.newsTimer = setTimeout(next, 500);
      return;
    }
    this.showToast(text, tone);
  }

  showToast(text, tone) {
    const box = this.find('.toasts');
    const t = document.createElement('div');
    t.className = tone;
    t.textContent = text;
    box.append(t);
    while (box.children.length > 2) box.firstChild.remove();
    setTimeout(() => t.classList.add('gone'), 2900);
    setTimeout(() => t.remove(), 3500);
  }

  banner(title, text) {
    const b = this.find('.banner');
    b.querySelector('h2').textContent = title;
    b.querySelector('p').textContent = text;
    b.classList.add('on');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => b.classList.remove('on'), 4400);
  }

  /** A small card under the clock for a timed game; null puts it away. */
  chip(title, text = '') {
    this.find('.chip').classList.toggle('on', !!title);
    if (!title) return;
    this.write('.chip b', title);
    this.write('.chip span', text);
  }

  /** The boost tank beside the speed: how full, and whether it burns. */
  boost(on, level, tank, burning) {
    const box = this.find('.boost');
    box.classList.toggle('on', on);
    if (!on) return;
    box.classList.toggle('burning', burning);
    box.classList.toggle('full', level > tank * 0.97);
    const width = `${Math.round((level / tank) * 200) / 2}%`;
    if (this.boostWidth !== width) box.querySelector('i b').style.width = this.boostWidth = width;
  }

  /** The combo: the latest trick, the points so far and the number they will be multiplied by. */
  combo(state) {
    const box = this.find('.combo');
    clearTimeout(this.comboTimer);
    const { name, points = 0, count = 0, live, banked, lost, empty } = state ?? {};
    box.classList.toggle('on', !!state);
    box.classList.toggle('lost', !!(lost || empty));
    if (!state) return;
    this.write('.combo b', empty ? 'Tank empty' : lost ? 'Combo lost' : banked ? `+${banked}` : live ? `${name} ${live}` : `${name}!`);
    this.write('.combo span', empty ? 'drift, jump or pass close to fill it' : lost ? 'that one hurt' : banked ? 'style points' : count ? `${points} x ${count}` : live ? 'keep sliding' : '');
    if (!live) {
      box.classList.remove('pop');
      void box.offsetWidth;
      box.classList.add('pop');
    }
    // Whatever is said last goes away by itself.
    this.comboTimer = setTimeout(() => box.classList.remove('on'), banked || lost || empty ? 1500 : live ? 700 : 3200);
  }

  /** The race against the wave: a mirror, and a line with the van and the water on it. */
  storm(state) {
    const box = this.find('.storm');
    box.classList.toggle('on', !!state);
    this.root.classList.toggle('stormy', !!state);
    if (!state) return void (this.frame = null);
    const { share, wave, gap, close, name, clock } = state;
    box.classList.toggle('close', close);
    const time = clock == null ? '' : `   |   Time ${clock.toFixed(1)} s`;
    this.write('.storm b', `${close ? `${Math.round(gap)} m!` : `${name} ${Math.round(gap)} m behind`}${time}`);
    box.querySelector('u').style.width = `${Math.max(0, wave) * 100}%`;
    box.querySelector('s').style.left = `${Math.min(1, share) * 100}%`;
  }

  /** Where the mirror hangs, in window pixels from the lower left. */
  mirrorFrame() {
    const size = `${innerWidth}x${innerHeight}`;
    if (this.root.classList.contains('few')) return null;
    if (this.frame && this.frameFor === size) return this.frame;
    this.frameFor = size;
    const r = this.find('.mirror').getBoundingClientRect();
    if (!r.width) return null;
    return (this.frame = { x: r.left, y: innerHeight - r.bottom, width: r.width, height: r.height });
  }

  /** White water over everything. */
  wash(on) {
    this.find('.wash').classList.toggle('on', on);
  }

  hint(text) {
    const h = this.find('.hint');
    h.innerHTML = text;
    h.classList.add('on');
    clearTimeout(this.hintTimer);
    this.hintTimer = setTimeout(() => h.classList.remove('on'), 11000);
  }

  /** A piece of help for someone who is stuck. */
  help(text) {
    const h = this.find('.help');
    h.innerHTML = `<b>Hint</b> ${withKeyCaps(text)}<small><kbd>T</kbd> shows this again</small>`;
    h.classList.add('on');
    clearTimeout(this.helpTimer);
    this.helpTimer = setTimeout(() => h.classList.remove('on'), 13000);
  }

  /** Flash the line of the lesson that was just finished. */
  tickLesson() {
    const card = this.find('.task');
    card.classList.remove('ticked');
    void card.offsetWidth;
    card.classList.add('ticked');
    this.find('.help').classList.remove('on');
  }

  prompt(label) {
    this.find('.prompt').classList.toggle('on', !!label);
    if (label) this.write('.prompt span', label);
  }

  update(dt, game) {
    this.miniMap.update(dt, game);
    this.marker.update(game, metres(game.navigation.distance ?? 0));
    this.horizon.update(dt, game);
    this.compassTimer -= dt;
    if (this.compassTimer <= 0) {
      this.compassTimer = 0.05;
      this.drawCompass(game);
    }
    this.timer -= dt;
    if (this.timer > 0) return;
    this.timer = 0.12;
    this.root.classList.toggle('talking', game.busy);
    this.find('.look').classList.toggle('on', !game.input.locked && !game.busy);
    this.showTask(game.navigation, game.step, game.firstRound.progress);
    this.showErrand(game.firstRound.active || game.gang.active || game.storm.active || game.mode !== 'van' ? null : game.stamps.line);
    this.rank.update(game.rewards);
    this.showGoals(game.gang.active ? null : game.stars.live());
    this.write('.starcount', String(game.stars.total));
    this.showSeason(game);
    this.showPurse(game);
    const riding = game.mode !== 'foot';
    this.find('.speed').classList.toggle('on', riding);
    if (riding) this.write('.speed b', String(Math.round(Math.abs(game.body.speed) * 3.6)));
  }

  showTask({ task, distance }, step, lesson) {
    if (this.written.get('step') !== step.text) {
      this.written.set('step', step.text);
      this.find('.task .next').innerHTML = withKeyCaps(step.text);
    }
    this.showLesson(lesson);
    this.find('.task').classList.toggle('free', !task);
    this.write('.task .title', task ? task.title : 'Free round');
    if (!task) return;
    this.write('.task .distance', metres(distance ?? 0));
    const trait = task.trait ? `${task.trait.label}${task.left != null ? `, ${Math.ceil(task.left)} s left` : ''} | ` : '';
    this.write('.task .detail', trait + task.detail);
    const meter = this.find('.task .meter');
    meter.classList.toggle('on', task.worth != null && !!task.trait);
    if (task.worth != null) meter.firstChild.style.width = `${task.worth}%`;
  }

  /** Speed, care and style, each with the star it would win right now. */
  showGoals(goals) {
    const row = this.find('.goals');
    row.classList.toggle('on', !!goals);
    goals?.forEach(({ on, text }, i) => {
      row.children[i].classList.toggle('won', on);
      this.write(`.goals span:nth-child(${i + 1})`, `\u2605 ${text}`);
    });
  }

  showLesson(lesson) {
    this.find('.lesson').classList.toggle('on', !!lesson);
    if (!lesson) return;
    this.write('.lesson .ticked', lesson.last ? `\u2713 ${lesson.last}` : 'Your first round');
    this.write('.lesson small', `Step ${lesson.step + 1} of ${lesson.count}`);
    this.find('.lesson i').style.setProperty('--done', `${(lesson.step / lesson.count) * 100}%`);
  }

  /** A short goal for the road, always one, always nearly done. */
  showErrand(line) {
    const box = this.find('.errand');
    box.classList.toggle('on', !!line);
    if (!line) return;
    const { words, got, need, done } = line;
    this.write('.errand .ticked', `${done ? '\u2713' : '\u25b8'} ${words}`);
    this.write('.errand small', done ? '+40' : need > 99 ? `${Math.round((got / need) * 100)}%` : `${got}/${need}`);
    box.querySelector('i').style.setProperty('--done', `${(got / need) * 100}%`);
  }

  showSeason({ journey, weather, front, stormDriving, body, storm }) {
    const h = Math.floor(journey.hour);
    const m = Math.floor(((journey.hour % 1) * 60) / 10) * 10;
    this.write('.time', `Day ${journey.day}  ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
    const near = -front.depthAt(body.position.x, body.position.z);
    this.write('.weather', front.power > 0.5 && near > 0 && near < 900 ? `Storm ${Math.max(10, Math.round(near / 10) * 10)} m` : weather.name);
    const flood = storm.active && storm.kind.flood;
    const rain = flood ? 'The Sluice Run' : storm.active ? null : stormDriving.line;
    this.find('.clock').classList.toggle('wet', !!rain);
    const left = daysLeft(journey);
    this.write('.season span', rain ? rain : journey.finished ? 'All seven lights burn' : left > 0 && !this.root.classList.contains('stormy') ? `Monsoon in ${left.toFixed(1)} days` : 'The monsoon is here');
    this.find('.season i b').style.width = `${journey.finished ? 0 : Math.max(0, Math.min(1, 1 - left / 7)) * 100}%`;
  }

  showPurse({ journey }) {
    this.write('.coins', String(journey.coins));
    this.write('.oil', String(journey.oil));
    const lamps = LIGHTHOUSES.map((l) => (journey.lit.includes(l.id) ? '<i class="lit"></i>' : '<i></i>')).join('') + `<span>${journey.lit.length}/${LIGHTHOUSES.length}</span>`;
    if (this.lampsHtml !== lamps) this.find('.purse .lamps').innerHTML = this.lampsHtml = lamps;
    this.write('.counts', `${journey.found.length}/${DISCOVERIES.length} places   ${journey.stamps.length}/${STAMPS.length} stamps`);
    let bag = '';
    for (let i = 0; i < bagSize(journey); i++) {
      const parcel = journey.bag[i];
      bag += parcel ? `<i style="background:${PARCEL_COLORS[i]}" title="${jobById(parcel.id).item}"></i>` : '<i class="empty"></i>';
    }
    if (this.bagHtml !== bag) this.find('.bag').innerHTML = this.bagHtml = bag;
  }

  drawCompass(game) {
    const g = this.compass;
    const h = 112;
    const w = Math.max(200, g.canvas.offsetWidth * 2);
    if (g.canvas.width !== w) g.canvas.width = w;
    g.clearRect(0, 0, w, h);
    const facing = Math.PI - game.chase.yaw;
    const place = (bearing) => w / 2 + wrapAngle(bearing - facing) * 300;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.lineJoin = 'round';
    for (let i = 0; i < 24; i++) {
      const x = place((i / 24) * Math.PI * 2);
      if (x < 20 || x > w - 20) continue;
      const name = { 0: 'N', 6: 'E', 12: 'S', 18: 'W' }[i];
      g.globalAlpha = Math.min(1, (w / 2 - Math.abs(x - w / 2)) / 90);
      if (name) {
        g.font = '700 34px Georgia, serif';
        g.lineWidth = 7;
        g.strokeStyle = 'rgba(16,34,54,.8)';
        g.strokeText(name, x, 24);
        g.fillStyle = name === 'N' ? '#ff8a78' : '#fff6e4';
        g.fillText(name, x, 24);
      } else {
        g.fillStyle = 'rgba(16,34,54,.55)';
        g.fillRect(x - 3, 14, 6, 20);
        g.fillStyle = '#fff6e4';
        g.fillRect(x - 1.5, 15, 3, 18);
      }
    }
    const p = game.body.position;
    const bearing = (x, z) => Math.atan2(x - p.x, -(z - p.z));
    const taken = [];
    // Most wanted first; whatever would touch an icon already drawn stays off this time.
    const mark = (kind, x, z, size, options) => {
      const at = place(bearing(x, z));
      if (at < 30 || at > w - 30 || taken.some((o) => Math.abs(o.at - at) < (o.size + size) / 2 + 4)) return;
      taken.push({ at, size });
      g.globalAlpha = Math.min(1, (w / 2 - Math.abs(at - w / 2)) / 70);
      drawIcon(g, kind, at, 74, size, options);
    };
    const { goal } = game.navigation;
    if (goal) mark('goal', goal.x, goal.z, 54);
    if (game.mode !== 'van' && goal?.kind !== 'van') mark('van', game.van.position.x, game.van.position.z, 42);
    if (game.journey.lesson.over) {
      const sights = [
        ...game.lighthouses.towers.map((t) => ({ kind: 'light', x: t.spec.x, z: t.spec.z, size: 40, options: { lit: t.lit } })),
        ...LANDMARKS.map((l) => ({ kind: 'landmark', x: l.x, z: l.z, size: 42, options: { id: l.id, color: REGIONS.find((r) => r.id === l.region).tint } })),
      ].map((s) => ({ ...s, away: Math.hypot(s.x - p.x, s.z - p.z) }));
      for (const s of sights.sort((a, b) => a.away - b.away)) if (s.away < 1500 || s.kind === 'landmark') mark(s.kind, s.x, s.z, s.size, s.options);
    }
    g.globalAlpha = 1;
  }
}
