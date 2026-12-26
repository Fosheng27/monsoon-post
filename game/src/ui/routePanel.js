// The route panel: a small chart with two or three coloured roads, and one line of plain facts for each.
import { drawIcon, mapSymbols, strokeRoute, toChart } from './mapPainter.js';

const [WIDTH, HEIGHT] = [880, 560];
export const RISKS = {
  storm: ['Storm', 'M5 13a5 5 0 0 1 1-10 6 6 0 0 1 11 1 5 5 0 0 1 2 9zM12 13l-4 7h4l-1 5 6-8h-4l2-4z'],
  gulls: ['Gulls', 'M1 9c4-5 8-5 11 1 3-6 7-6 11-1-4-2-7-1-9 4l-2 5-2-5C8 8 5 7 1 9z'],
  rough: ['Rough', 'M1 20 7 9l4 6 5-10 7 15zM3 23h18v2H3z'],
  sights: ['Sights', 'M12 5C6 5 2 10 1 13c1 3 5 8 11 8s10-5 11-8c-1-3-5-8-11-8zm0 3a5 5 0 1 1 0 10 5 5 0 0 1 0-10zm0 3a2 2 0 1 0 0 4 2 2 0 0 0 0-4z'],
};
const MEANS = { storm: 'Storm: wet road, lightning, half as much again.', gulls: 'Gulls: they lie in wait there.', rough: 'Rough: narrow, loose and slippery.', sights: 'Sights: something new to find.' };
export const clock = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

export class RoutePanel {
  constructor(parent, game, chart) {
    this.game = game;
    this.chart = chart;
    this.root = document.createElement('section');
    this.root.className = 'routes airmail hidden';
    this.root.innerHTML = `<canvas width="${WIDTH}" height="${HEIGHT}"></canvas><div><h2>Which way?</h2><p></p><ol></ol><small></small></div>`;
    parent.append(this.root);
    this.isOpen = false;
    addEventListener('keydown', (e) => this.key(e));
  }

  open({ job, who, place, options, pick }) {
    this.isOpen = true;
    this.openedAt = performance.now();
    Object.assign(this, { options, pick, job, hot: 0 });
    this.game.input.release();
    this.root.querySelector('p').textContent = `${job.item} to ${who}, ${place}`;
    this.root.querySelector('ol').replaceChildren(...options.map((o, i) => {
      const li = document.createElement('li');
      li.style.setProperty('--route', o.color);
      li.innerHTML = `<kbd>${i + 1}</kbd><b>${o.name}</b><span class="time">${clock(o.time)}</span><span class="coins">${o.pay} coins</span><em>${o.risks.map((r) => `<i class="${r}"><svg viewBox="0 0 24 26"><path fill-rule="evenodd" d="${RISKS[r][1]}"/></svg>${RISKS[r][0]}</i>`).join('') || '<i class="calm">Quiet road</i>'}</em>`;
      li.onmouseenter = () => {
        this.hot = i;
        this.draw();
      };
      li.onclick = () => this.choose(i);
      return li;
    }));
    this.root.classList.remove('hidden');
    this.draw();
  }

  draw() {
    const g = this.root.querySelector('canvas').getContext('2d');
    const points = this.options.flatMap((o) => o.way);
    const [xs, zs] = [points.map((p) => p.x), points.map((p) => p.z)];
    const [left, right, top, bottom] = [Math.min(...xs), Math.max(...xs), Math.min(...zs), Math.max(...zs)];
    const scale = Math.min(WIDTH / (right - left + 260), HEIGHT / (bottom - top + 260), 1.5);
    const [cx, cz] = [(left + right) / 2, (top + bottom) / 2];
    const project = (x, z) => [WIDTH / 2 + (x - cx) * scale, HEIGHT / 2 + (z - cz) * scale];
    const [ox, oy] = project(0, 0);
    const k = scale / (toChart(1) - toChart(0));
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.fillStyle = '#144670';
    g.fillRect(0, 0, WIDTH, HEIGHT);
    g.drawImage(this.chart, ox - toChart(0) * k, oy - toChart(0) * k, this.chart.width * k, this.chart.height * k);
    this.game.front.draw(g, project, scale, { width: WIDTH, height: HEIGHT });
    const order = this.options.map((_, i) => i).sort((a, b) => (a === this.hot) - (b === this.hot));
    for (const i of order) strokeRoute(g, this.options[i].way, project, i === this.hot ? 13 : 8, this.options[i].color);
    for (const s of mapSymbols(this.game)) {
      if (s.kind !== 'landmark' && s.kind !== 'light') continue;
      drawIcon(g, s.kind, ...project(s.x, s.z), 34, s);
    }
    const end = this.options[0].way.at(-1);
    const start = this.options[0].way[0];
    drawIcon(g, 'player', ...project(start.x, start.z), 40);
    drawIcon(g, 'goal', ...project(end.x, end.z), 46);
    this.root.querySelector('small').textContent = this.options[this.hot].risks.map((r) => MEANS[r]).join(' ') || 'A quiet road, nothing in the way.';
    this.root.querySelectorAll('li').forEach((li, i) => li.classList.toggle('hot', i === this.hot));
  }

  choose(i) {
    const option = this.options[i];
    if (!option || !this.isOpen) return;
    this.isOpen = false;
    this.root.classList.add('hidden');
    this.game.input.pressed.clear();
    this.game.input.grab();
    this.game.audio.chime('take');
    this.pick(option);
  }

  key(e) {
    // A key still held from the talk before must not choose the road.
    if (!this.isOpen || e.repeat || performance.now() - this.openedAt < 350) return;
    const digit = /^(?:Digit|Numpad)([1-3])$/.exec(e.code);
    if (digit) return this.choose(Number(digit[1]) - 1);
    if (e.code === 'KeyE' || e.code === 'Enter') return this.choose(this.hot);
    if (e.code === 'Escape') return this.choose(0);
    const step = { ArrowUp: -1, KeyW: -1, ArrowDown: 1, KeyS: 1 }[e.code];
    if (!step) return;
    this.hot = (this.hot + step + this.options.length) % this.options.length;
    this.draw();
  }
}
