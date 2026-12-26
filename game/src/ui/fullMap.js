// The full chart: every road, light and landmark, with a task list, zoom, and a marker you can place.
import { ROUTE_COLORS } from '../quests/routeChoice.js';
import { monsoonCloseness } from '../quests/journey.js';
import { HALF_WORLD, LIGHTHOUSES, REGIONS, WORLD_SIZE } from '../world/regions.js';
import { sheet } from './interfaceScale.js';
import { RISKS, clock } from './routePanel.js';
import { drawIcon, mapSymbols, strokeRoute } from './mapPainter.js';
import { clamp } from '../core/mathTools.js';

export class FullMap {
  constructor(parent, chart, game) {
    this.game = game;
    this.chart = chart;
    this.root = document.createElement('section');
    this.root.className = 'fullmap hidden';
    this.root.innerHTML = `
      <aside class="airmail"><h2>The Pelita Isles</h2><div class="lamps"></div><h3>Your mail round</h3><ol class="tasks"></ol>
        <div class="legend"></div><p class="keys">Click sets a marker, wheel zooms, drag moves. <b>Tab</b> folds this list, <b>M</b> closes.</p></aside>
      <div class="chart"><canvas></canvas><div class="ways"></div></div>`;
    parent.append(this.root);
    this.canvas = this.root.querySelector('canvas');
    this.g = this.canvas.getContext('2d');
    this.zoom = 1;
    this.centre = { x: 0, z: 0 };
    this.isOpen = false;
    this.bindMouse();
    this.drawLegend();
    addEventListener('resize', () => this.isOpen && this.draw());
    addEventListener('keydown', (e) => {
      if (!this.isOpen || e.code !== 'Tab') return;
      e.preventDefault();
      this.root.classList.toggle('folded');
      this.draw();
    });
  }

  bindMouse() {
    const c = this.canvas;
    let drag = null;
    c.addEventListener('mousedown', (e) => (drag = { x: e.clientX / sheet.scale, y: e.clientY / sheet.scale, moved: 0 }));
    addEventListener('mousemove', (e) => {
      if (!drag || !this.isOpen) return;
      const [dx, dy] = [e.clientX / sheet.scale - drag.x, e.clientY / sheet.scale - drag.y];
      drag.moved += Math.abs(dx) + Math.abs(dy);
      drag.x = e.clientX / sheet.scale;
      drag.y = e.clientY / sheet.scale;
      this.centre.x -= dx / this.scale;
      this.centre.z -= dy / this.scale;
      this.draw();
    });
    addEventListener('mouseup', (e) => {
      if (drag && drag.moved < 5 && this.isOpen) this.placeMarker(e);
      drag = null;
    });
    c.addEventListener('wheel', (e) => {
      this.zoom = clamp(this.zoom * (e.deltaY < 0 ? 1.18 : 0.85), 1, 5);
      this.draw();
    }, { passive: true });
  }

  placeMarker(e) {
    const r = this.canvas.getBoundingClientRect();
    const x = this.centre.x + (e.clientX - r.left - r.width / 2) / sheet.scale / this.scale;
    const z = this.centre.z + (e.clientY - r.top - r.height / 2) / sheet.scale / this.scale;
    const { game } = this;
    const old = game.waypoint;
    if (old && Math.hypot(old.x - x, old.z - z) < 26 / this.scale) game.navigation.setWaypoint(null);
    else game.navigation.setWaypoint({ x, z });
    this.refresh();
  }

  toggle(open = !this.isOpen) {
    this.isOpen = open;
    this.root.classList.toggle('hidden', !open);
    if (!open) {
      this.game.input.grab();
      return;
    }
    this.game.input.release();
    this.zoom = 1;
    this.centre = { x: 0, z: 0 };
    this.refresh();
  }

  refresh() {
    const { game } = this;
    const { journey, navigation } = game;
    navigation.task = navigation.current();
    navigation.plan();
    this.root.querySelector('.lamps').innerHTML = LIGHTHOUSES.map((l) => `<i class="${journey.lit.includes(l.id) ? 'lit' : ''}" title="${l.name}"></i>`).join('') + `<span>${journey.lit.length} of ${LIGHTHOUSES.length} lights burning</span>`;
    const list = this.root.querySelector('.tasks');
    list.replaceChildren(...this.shortList(navigation.tasks()).map((t) => {
      const li = document.createElement('li');
      li.className = t.id === navigation.task?.id ? 'on' : '';
      li.innerHTML = `<b>${t.title}</b><span>${t.detail}</span>`;
      li.onclick = () => {
        journey.tracked = t.id;
        this.refresh();
      };
      return li;
    }));
    this.draw();
  }

  /** Seven lines at most, and always one Lamp Run that still has a better medal to give. */
  shortList(all) {
    const { journey } = this.game;
    const rest = all.filter((t) => t.kind !== 'run');
    const runs = all.filter((t) => t.kind === 'run').sort((a, b) => (journey.medals[a.id.slice(4)] ?? 0) - (journey.medals[b.id.slice(4)] ?? 0));
    const followed = runs.find((t) => t.id === journey.tracked);
    const some = [followed, ...runs.filter((t) => t !== followed)].filter(Boolean).slice(0, Math.max(1, 7 - rest.length));
    return [...rest.slice(0, 7 - some.length), ...some];
  }

  drawLegend() {
    const entries = [['mail', 'Mail waiting', {}], ['light', 'Dark light', {}], ['light', 'Lit light', { lit: true }], ['workshop', 'Workshop', {}], ['found', 'Discovery', {}], ['hint', 'Rumour', {}], ['van', 'Van', {}], ['boat', 'Boat', {}], ['gate', 'Adventure', { color: '#7ff0e4' }]];
    const box = this.root.querySelector('.legend');
    for (const [kind, label, options] of entries) {
      const item = document.createElement('span');
      const c = document.createElement('canvas');
      c.width = c.height = 44;
      drawIcon(c.getContext('2d'), kind, 22, 24, 34, options);
      item.append(c, label);
      box.append(item);
    }
  }

  draw() {
    const frame = this.canvas.parentElement;
    const box = { width: frame.clientWidth, height: frame.clientHeight };
    const ratio = Math.min(devicePixelRatio, 2) * sheet.scale;
    this.canvas.width = box.width * ratio;
    this.canvas.height = box.height * ratio;
    const { g } = this;
    g.setTransform(ratio, 0, 0, ratio, 0, 0);
    this.scale = (Math.min(box.width, box.height) / (WORLD_SIZE * 0.93)) * this.zoom;
    const limit = HALF_WORLD * (1 - 0.8 / this.zoom);
    this.centre.x = clamp(this.centre.x, -Math.max(limit, 0), Math.max(limit, 0));
    this.centre.z = clamp(this.centre.z, -Math.max(limit, 0), Math.max(limit, 0));
    const project = (x, z) => [box.width / 2 + (x - this.centre.x) * this.scale, box.height / 2 + (z - this.centre.z) * this.scale];
    g.fillStyle = '#144670';
    g.fillRect(0, 0, box.width, box.height);
    const [ox, oy] = project(-HALF_WORLD, -HALF_WORLD);
    g.imageSmoothingQuality = 'high';
    g.drawImage(this.chart, ox, oy, WORLD_SIZE * this.scale, WORLD_SIZE * this.scale);
    this.drawGrid(g, box, project);
    this.game.front.draw(g, project, this.scale, box, monsoonCloseness(this.game.journey));
    // The ways not taken stay on the chart, thinner, as long as the parcel is under way.
    for (const o of this.game.routes.others) strokeRoute(g, o.way, project, 5, o.color);
    strokeRoute(g, this.game.navigation.route, project, 9, this.game.routes.color ?? ROUTE_COLORS[0]);
    this.drawLabels(g, project);
    this.writeKey();
  }

  /** What the colours mean, while there is something to choose or a storm to dodge. */
  writeKey() {
    const { routes, front } = this.game;
    const ways = routes.current && routes.offered?.id === routes.current.id ? routes.offered.options : [];
    const rows = ways.map((o) => `<li class="${o.color === routes.current.chosen.color ? 'on' : ''}" style="--route:${o.color}"><i></i><b>${o.name}</b><span>${clock(o.time)}</span><span>${o.pay} coins</span><em>${o.risks.map((r) => RISKS[r][0]).join(', ') || 'Quiet'}</em></li>`);
    if (front.power > 0.3 && front.curtain.visible) rows.push('<li class="rain"><i></i><b>Storm now</b><em>+50% pay, wet, lightning. Dashes: tonight</em></li>');
    this.root.querySelector('.ways').innerHTML = rows.length ? `<ol>${rows.join('')}</ol>` : '';
  }

  drawGrid(g, box, project) {
    g.strokeStyle = 'rgba(255,255,255,.09)';
    g.lineWidth = 1;
    for (let v = -HALF_WORLD; v <= HALF_WORLD; v += 300) {
      const [x, y] = project(v, v);
      g.beginPath();
      g.moveTo(x, 0); g.lineTo(x, box.height);
      g.moveTo(0, y); g.lineTo(box.width, y);
      g.stroke();
    }
  }

  drawLabels(g, project) {
    const { game } = this;
    const write = (text, x, y, font, color) => {
      g.font = font;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.lineJoin = 'round';
      g.lineWidth = 4.5;
      g.strokeStyle = 'rgba(16,34,54,.88)';
      g.strokeText(text, x, y);
      g.fillStyle = color;
      g.fillText(text, x, y);
    };
    // Lighthouses are what the chart is about: they are drawn half as large again.
    const symbols = mapSymbols(game).map((s) => (s.kind === 'light' ? { ...s, size: 42 } : s.kind === 'gate' ? { ...s, size: 32 } : s));
    // Labels look for a free spot around their symbol: below, above, then to either side.
    const taken = symbols.map((s) => {
      const [x, y] = project(s.x, s.z);
      const r = s.size * 0.5;
      return [x - r, y - r, x + r, y + r];
    });
    const label = (text, x, y, gap, height, font, color) => {
      g.font = font;
      const half = g.measureText(text).width / 2 + 3;
      const spots = [[0, gap], [0, -gap], [half + gap * 0.7, 0], [-half - gap * 0.7, 0], [0, gap * 1.8], [0, -gap * 1.8], [half, gap * 1.3], [-half, gap * 1.3], [0, gap * 2.6], [0, -gap * 2.6]];
      const box = ([dx, dy]) => [x + dx - half, y + dy - height / 2, x + dx + half, y + dy + height / 2];
      const spot = spots.find((o) => {
        const b = box(o);
        return !taken.some((t) => b[0] < t[2] && b[2] > t[0] && b[1] < t[3] && b[3] > t[1]);
      }) ?? spots[0];
      taken.push(box(spot));
      write(text, x + spot[0], y + spot[1], font, color);
    };
    for (const s of symbols) {
      const [x, y] = project(s.x, s.z);
      drawIcon(g, s.kind, x, y, s.size * (1 + (this.zoom - 1) * 0.15), s);
    }
    for (const r of REGIONS) {
      const [x, y] = project(r.x, r.z);
      label(r.name, x, y, 26, 22, '700 21px Georgia, serif', r.tint);
    }
    for (const s of symbols) {
      const [x, y] = project(s.x, s.z);
      if (s.kind === 'light') label(s.label.replace(' Light', ''), x, y, 30, 18, 'italic 700 16px Georgia, serif', s.lit ? '#ffe28a' : '#e8edf2');
      else if (s.label && this.zoom > 2.2) label(s.label, x, y, 21, 14, '13px "Trebuchet MS", sans-serif', '#fff');
    }
    if (game.navigation.goal) drawIcon(g, 'goal', ...project(game.navigation.goal.x, game.navigation.goal.z - 21 / this.scale), 52);
    drawIcon(g, 'player', ...project(game.body.position.x, game.body.position.z), 44, { turn: Math.PI - game.body.yaw });
  }
}
