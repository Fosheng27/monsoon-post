// Paints the chart of the isles straight from the terrain, so both maps always match the world. Also draws map icons.
import { clamp, lerp } from '../core/mathTools.js';
import { CELL, GRID } from '../world/heightField.js';
import { HALF_WORLD, LANDMARKS, REGIONS, WORLD_SIZE } from '../world/regions.js';

export const CHART = 1600;
export const toChart = (v) => ((v + HALF_WORLD) / WORLD_SIZE) * CHART;

const PAPER = [214, 196, 150];

function terrainImage(field, paint) {
  const c = document.createElement('canvas');
  c.width = c.height = GRID;
  const g = c.getContext('2d');
  const image = g.createImageData(GRID, GRID);
  const sea = [[118, 214, 200], [58, 166, 178], [28, 104, 142], [20, 70, 112]];
  for (let j = 0; j < GRID; j++) {
    for (let i = 0; i < GRID; i++) {
      const k = j * GRID + i;
      const h = field.data[k];
      const o = k * 4;
      if (h < 0) {
        const t = clamp(Math.sqrt(-h / 30)) * 2.999;
        const n = Math.floor(t);
        for (let q = 0; q < 3; q++) image.data[o + q] = lerp(sea[n][q], sea[n + 1][q], t - n);
      } else {
        const light = ((field.at(i + 1, j) - field.at(i - 1, j)) * 0.7 + (field.at(i, j + 1) - field.at(i, j - 1)) * 0.7) / (2 * CELL);
        let shade = clamp(1.1 - light * -0.75, 0.5, 1.5);
        if (h > 12 && Math.floor(h / 20) !== Math.floor(Math.min(field.at(i + 1, j), field.at(i, j + 1)) / 20)) shade *= 0.84;
        const steep = clamp(Math.abs(light) * 1.2 - 0.5);
        // Laid over warm paper, so roads and symbols stay the brightest things on the chart.
        for (let q = 0; q < 3; q++) image.data[o + q] = lerp(lerp(paint.color[o + q], [150, 142, 138][q], steep), PAPER[q], 0.3) * shade * 0.86 + 6;
      }
      image.data[o + 3] = 255;
    }
  }
  g.putImageData(image, 0, 0);
  return c;
}

export function paintChart(field, paint, roads) {
  const c = document.createElement('canvas');
  c.width = c.height = CHART;
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(terrainImage(field, paint), 0, 0, CHART, CHART);
  g.lineJoin = g.lineCap = 'round';
  const trace = (road) => {
    g.beginPath();
    road.points.forEach((p, i) => (i ? g.lineTo(toChart(p.x), toChart(p.z)) : g.moveTo(toChart(p.x), toChart(p.z))));
    g.stroke();
  };
  for (const [width, color, dirtColor] of [[11, '#3b3a44', '#6d4a2c'], [6.5, '#fff3d2', '#e2b57c']]) {
    for (const road of roads.roads) {
      g.lineWidth = road.dirt ? width * 0.7 : width;
      g.strokeStyle = road.dirt ? dirtColor : color;
      g.setLineDash(road.dirt && width < 8 ? [9, 9] : []);
      trace(road);
    }
  }
  g.setLineDash([]);
  g.strokeStyle = '#d8432f';
  g.lineWidth = 6.5;
  for (const road of roads.roads) {
    for (let i = 1; i < road.points.length; i++) {
      const [a, b] = [road.points[i - 1], road.points[i]];
      if (!a.bridge || !b.bridge) continue;
      g.beginPath();
      g.moveTo(toChart(a.x), toChart(a.z));
      g.lineTo(toChart(b.x), toChart(b.z));
      g.stroke();
    }
  }
  return c;
}

const LANDMARK_GLYPHS = {
  fishbone: (g) => { g.rect(-3, -6, 6, 15); g.moveTo(-5, -5); g.lineTo(0, -11); g.lineTo(5, -5); },
  skywheel: (g) => { g.arc(0, -1, 7.5, 0, 7); g.moveTo(-7, -1); g.lineTo(7, -1); g.moveTo(0, -8); g.lineTo(0, 6); g.moveTo(-6, 10); g.lineTo(0, -1); g.lineTo(6, 10); },
  banyan: (g) => { g.arc(0, -4, 7, 0, 7); g.moveTo(-4, 9); g.lineTo(-2, 2); g.moveTo(4, 9); g.lineTo(2, 2); g.moveTo(0, 9); g.lineTo(0, 2); },
  windgate: (g) => { g.moveTo(-7, 9); g.lineTo(-7, -6); g.lineTo(7, -6); g.lineTo(7, 9); g.moveTo(-9, -9); g.lineTo(9, -9); },
  heron: (g) => { g.moveTo(0, 10); g.lineTo(0, 2); g.arc(0, -1, 4, 1.5, 7.6); g.moveTo(2, -4); g.lineTo(1, -10); g.lineTo(8, -8); },
  ship: (g) => { g.moveTo(-4, 9); g.lineTo(-5, -3); g.lineTo(0, -11); g.lineTo(5, -3); g.lineTo(4, 9); g.closePath(); },
  mantis: (g) => { g.moveTo(-6, 9); g.lineTo(-3, -3); g.lineTo(2, -3); g.lineTo(5, 9); g.moveTo(-1, -3); g.lineTo(4, -10); g.lineTo(9, -3); },
};

/** Draw one map symbol centred on x, y. */
export function drawIcon(g, kind, x, y, size, { color = '#fff', lit = false, id = null, turn = 0, medal = 0 } = {}) {
  g.save();
  g.translate(x, y);
  g.scale(size / 24, size / 24);
  g.lineJoin = g.lineCap = 'round';
  if (kind === 'landmark') {
    g.fillStyle = color;
    g.strokeStyle = '#1d2f45';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(0, 0, 13, 0, 7);
    g.fill();
    g.stroke();
    g.beginPath();
    LANDMARK_GLYPHS[id](g);
    g.lineWidth = 2.2;
    g.scale(0.78, 0.78);
    g.stroke();
  } else if (kind === 'light') {
    if (lit) {
      g.fillStyle = 'rgba(255,214,94,.45)';
      g.beginPath();
      g.arc(0, -6, 12, 0, 7);
      g.fill();
      g.fillStyle = 'rgba(255,233,150,.8)';
      g.beginPath();
      for (const s of [-1, 1]) { g.moveTo(s * 3, -8); g.lineTo(s * 17, -13); g.lineTo(s * 17, -3); g.closePath(); }
      g.fill();
    }
    g.fillStyle = lit ? '#ffd45e' : '#8f98a6';
    g.strokeStyle = '#1d2f45';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-5, 10); g.lineTo(-3, -5); g.lineTo(3, -5); g.lineTo(5, 10); g.closePath();
    g.moveTo(-4.5, -5); g.lineTo(-4.5, -10); g.lineTo(0, -13); g.lineTo(4.5, -10); g.lineTo(4.5, -5); g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = lit ? '#d8432f' : '#5c6675';
    g.fillRect(-3.4, -1.5, 6.8, 3.2);
    g.fillRect(-4.2, 4, 8.4, 3.4);
  } else if (kind === 'player') {
    g.rotate(turn);
    g.fillStyle = '#fff';
    g.strokeStyle = '#d8332a';
    g.lineWidth = 3.4;
    g.beginPath();
    g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath();
    g.stroke();
    g.fill();
  } else if (kind === 'goal') {
    g.fillStyle = '#1583ff';
    g.strokeStyle = '#fff';
    g.lineWidth = 2.2;
    g.beginPath();
    g.moveTo(0, 12); g.bezierCurveTo(-13, -3, -8, -13, 0, -13); g.bezierCurveTo(8, -13, 13, -3, 0, 12);
    g.fill();
    g.stroke();
    g.fillStyle = '#fff';
    g.beginPath();
    g.arc(0, -4, 3.6, 0, 7);
    g.fill();
  } else if (kind === 'gate') {
    g.fillStyle = color;
    g.strokeStyle = '#1d2f45';
    g.lineWidth = 2.4;
    g.beginPath();
    g.moveTo(-11, 11); g.lineTo(-11, -1); g.arc(0, -1, 11, Math.PI, 0); g.lineTo(11, 11); g.lineTo(5.5, 11); g.lineTo(5.5, 0); g.arc(0, 0, 5.5, 0, Math.PI, true); g.lineTo(-5.5, 11); g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = medal ? ['', '#c9793a', '#dfe6ee', '#ffd45e'][medal] : '#fff';
    g.beginPath();
    g.arc(0, 5, 3.4, 0, 7);
    g.fill();
    g.stroke();
  } else if (kind === 'mail') {
    g.fillStyle = '#fff6e4';
    g.strokeStyle = '#d8332a';
    g.lineWidth = 2.4;
    g.beginPath();
    g.rect(-10, -7, 20, 14);
    g.fill();
    g.stroke();
    g.beginPath();
    g.moveTo(-10, -7); g.lineTo(0, 2); g.lineTo(10, -7);
    g.stroke();
  } else {
    const style = { van: ['#ee5a36', 'V'], boat: ['#1f8f8a', 'B'], workshop: ['#f4b52e', 'W'], found: ['#8a72cf', '\u2605'], hint: ['#5b6b80', '?'] }[kind];
    g.fillStyle = style[0];
    g.strokeStyle = '#fff';
    g.lineWidth = 2.2;
    g.beginPath();
    g.arc(0, 0, 9.5, 0, 7);
    g.fill();
    g.stroke();
    g.fillStyle = '#fff';
    g.font = '700 13px "Trebuchet MS", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(style[1], 0, 1);
  }
  g.restore();
}

/** Every symbol the maps show, in drawing order. */
export function mapSymbols(game) {
  const { journey, world } = game;
  const list = [];
  for (const d of game.discoveryList) {
    if (journey.found.includes(d.id)) list.push({ kind: 'found', x: d.x, z: d.z, size: 17, label: d.name });
    else if (game.discoveries.isHinted(d, game.body.position, journey, game.lighthouses)) list.push({ kind: 'hint', x: d.x, z: d.z, size: 17 });
  }
  for (const key of ['townWorkshop', 'harbourWorkshop']) list.push({ kind: 'workshop', x: world.spots[key].x, z: world.spots[key].z, size: 17 });
  for (const l of LANDMARKS) list.push({ kind: 'landmark', x: l.x, z: l.z, size: 25, id: l.id, color: REGIONS.find((r) => r.id === l.region).tint, label: l.name });
  for (const t of game.lighthouses.towers) list.push({ kind: 'light', x: t.spec.x, z: t.spec.z, size: 27, lit: journey.lit.includes(t.spec.id), label: t.spec.name });
  list.push(...game.sides.symbols());
  for (const task of game.navigation.tasks()) if (task.kind === 'pickup') list.push({ kind: 'mail', x: task.x, z: task.z, size: 20 });
  if (game.mode !== 'van') list.push({ kind: 'van', x: game.van.position.x, z: game.van.position.z, size: 20 });
  if (game.mode !== 'boat') list.push({ kind: 'boat', x: game.boat.position.x, z: game.boat.position.z, size: 20 });
  return list;
}

export function strokeRoute(g, route, project, width, color = '#1583ff') {
  if (route.length < 2) return;
  g.lineJoin = g.lineCap = 'round';
  for (const [w, ink] of [[width * 1.9, 'rgba(255,255,255,.92)'], [width, color]]) {
    g.lineWidth = w;
    g.strokeStyle = ink;
    g.beginPath();
    route.forEach((p, i) => {
      const [x, y] = project(p.x, p.z);
      if (i) g.lineTo(x, y);
      else g.moveTo(x, y);
    });
    g.stroke();
  }
}
