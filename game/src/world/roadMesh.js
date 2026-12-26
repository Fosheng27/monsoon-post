// The visible road: a draped ribbon with painted lines, timber causeways, and one tall red bridge.
import * as THREE from '../../vendor/three.module.min.js';
import { materials } from '../core/materials.js';
import { MeshBuilder } from '../core/meshBuilder.js';

function stripTexture(dirt) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = dirt ? '#c69c69' : '#a5a298';
  g.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 2600; i++) {
    const v = (Math.sin(i * 91.7) * 43758.5) % 1;
    g.fillStyle = `rgba(${v > 0 ? '255,240,220' : '20,18,24'},${dirt ? 0.07 : 0.035})`;
    g.fillRect((i * 37.7) % 128, (i * 91.3) % 256, 2 + (i % 3), 2 + (i % 4));
  }
  if (dirt) {
    g.fillStyle = 'rgba(90,60,35,.28)';
    g.fillRect(26, 0, 18, 256);
    g.fillRect(84, 0, 18, 256);
    g.fillStyle = 'rgba(130,160,70,.35)';
    g.fillRect(56, 0, 14, 256);
  } else {
    g.fillStyle = '#fffaf0';
    g.fillRect(6, 0, 4, 256);
    g.fillRect(118, 0, 4, 256);
    g.fillStyle = '#f5b83d';
    g.fillRect(61, 20, 6, 118);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

function ribbonGeometry(road, field) {
  const across = [-1, -0.5, 0, 0.5, 1];
  const position = [];
  const normal = [];
  const uv = [];
  const index = [];
  const up = new THREE.Vector3();
  road.points.forEach((p, i) => {
    for (const a of across) {
      const x = p.x - p.dz * a * road.halfWidth;
      const z = p.z + p.dx * a * road.halfWidth;
      const y = p.bridge ? Math.max(p.y + 0.03, field.sample(x, z) + 0.09) : Math.max(field.sample(x, z), p.y - 0.4) + 0.09;
      position.push(x, y, z);
      if (p.bridge) up.set(0, 1, 0);
      else field.normalInto(up, x, z, 3);
      normal.push(up.x, up.y, up.z);
      uv.push((a + 1) / 2, (i * 4) / 9);
    }
    if (i > 0) {
      const b = i * 5;
      for (let k = 0; k < 4; k++) index.push(b - 5 + k, b - 4 + k, b + k, b + k, b - 4 + k, b + 1 + k);
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/** Deck, rails and piles under every bridge sample; the harbour crossing also gets towers and cables. */
function buildBridges(road, field) {
  const b = new MeshBuilder();
  const grand = road.id === 'Heron Bridge';
  const deckColor = grand ? '#c9c2b4' : '#8d6a45';
  const railColor = grand ? '#d8432f' : '#a67c4e';
  const deck = road.points.filter((p) => p.bridge);
  if (!deck.length) return null;
  for (let i = 0; i < road.points.length - 1; i++) {
    const p = road.points[i];
    const q = road.points[i + 1];
    if (!p.bridge || !q.bridge) continue;
    const hw = road.halfWidth + 0.5;
    const side = (s, y0, y1) => [[p.x - p.dz * s, p.y + y0, p.z + p.dx * s], [q.x - q.dz * s, q.y + y1, q.z + q.dx * s]];
    const run = Math.hypot(q.x - p.x, q.z - p.z);
    b.box(hw * 2, 0.5, run + 0.15, deckColor, {
      x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 - 0.5, z: (p.z + q.z) / 2, ry: Math.atan2(q.x - p.x, q.z - p.z), rx: -Math.atan2(q.y - p.y, run),
    });
    for (const s of [-hw, hw]) {
      const [ra, rb] = side(s, 1, 1);
      b.beam(ra, rb, 0.09, railColor, { sides: 4 });
      b.beam([ra[0], ra[1] - 1.2, ra[2]], [ra[0], ra[1] + 0.12, ra[2]], 0.1, railColor, { sides: 4 });
      const bed = field.sample(ra[0], ra[2]);
      if (!grand && i % 2 === 0) b.beam([ra[0], Math.min(bed, -1) - 1, ra[2]], [ra[0], ra[1] - 1, ra[2]], 0.2, '#6d5338');
    }
  }
  if (grand) buildTowers(b, deck, road, field);
  return b;
}

function buildTowers(b, deck, road, field) {
  const hw = road.halfWidth + 1.2;
  const red = '#d8432f';
  const towers = [Math.floor(deck.length * 0.27), Math.floor(deck.length * 0.73)];
  const tops = [];
  for (const t of towers) {
    const p = deck[t];
    const top = p.y + 24;
    for (const s of [-hw, hw]) {
      const x = p.x - p.dz * s;
      const z = p.z + p.dx * s;
      b.beam([x, field.sample(x, z) - 2, z], [x, top, z], 0.75, red, { sides: 6 });
      b.ball(1, '#ffd98a', { x, y: top + 0.8, z, glow: 1.6 });
    }
    for (const h of [9, 17, 23]) b.beam([p.x + p.dz * hw, p.y + h, p.z - p.dx * hw], [p.x - p.dz * hw, p.y + h, p.z + p.dx * hw], 0.5, red);
    tops.push({ index: t, y: top });
  }
  const anchors = [{ index: 0, y: deck[0].y + 1.2 }, ...tops, { index: deck.length - 1, y: deck.at(-1).y + 1.2 }];
  for (let a = 0; a < anchors.length - 1; a++) {
    const [from, to] = [anchors[a], anchors[a + 1]];
    const count = to.index - from.index;
    const sag = a === 1 ? 17 : 3;
    for (const s of [-hw, hw]) {
      let previous = null;
      for (let i = 0; i <= count; i++) {
        const t = i / count;
        const p = deck[from.index + i];
        const y = from.y + (to.y - from.y) * t - 4 * sag * t * (1 - t);
        const here = [p.x - p.dz * s, Math.max(y, p.y + 1.2), p.z + p.dx * s];
        if (previous) b.beam(previous, here, 0.16, red, { sides: 4 });
        if (i % 2 === 0) b.beam([here[0], p.y, here[2]], here, 0.05, '#f0cdb4', { sides: 3 });
        previous = here;
      }
    }
  }
}

export function buildRoadMeshes(roads, field) {
  const group = new THREE.Group();
  const surface = [false, true].map((dirt) => new THREE.MeshLambertMaterial({
    map: stripTexture(dirt), polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
  }));
  for (const road of roads.roads) {
    const ribbon = new THREE.Mesh(ribbonGeometry(road, field), surface[road.dirt ? 1 : 0]);
    ribbon.receiveShadow = true;
    group.add(ribbon);
    const bridges = buildBridges(road, field);
    if (bridges) group.add(bridges.mesh(materials.solid));
  }
  return group;
}
