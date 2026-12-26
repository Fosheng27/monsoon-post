// The island road: a ring through every region, a bridge to the harbour, a valley trail, and the GPS that uses them.
import { clamp, lerp, smoothstep } from '../core/mathTools.js';
import { GRID } from './heightField.js';

const NODES = {
  town: [-575, 262], terrace: [-470, -30], jungle: [-385, -440], pass: [70, -275], mangrove: [455, -190],
  valleyEast: [425, 150], beach: [345, 305], harbour: [700, 590], brasshand: [842, 580], tallow: [-848, 256],
  cloudhook: [174, -380],
};
const ROADS = [
  { id: 'Rice Road', from: 'town', to: 'terrace', via: [[-615, 170], [-580, 60], [-520, -10]] },
  { id: 'Fern Road', from: 'terrace', to: 'jungle', via: [[-455, -110], [-480, -200], [-440, -290], [-445, -370]] },
  { id: 'Cloud Climb', from: 'jungle', to: 'pass', via: [[-300, -490], [-190, -480], [-150, -405], [-75, -375], [-20, -310]] },
  { id: 'Kite Descent', from: 'pass', to: 'mangrove', via: [[150, -235], [185, -165], [265, -130], [350, -175]] },
  { id: 'Heron Road', from: 'mangrove', to: 'valleyEast', via: [[500, -110], [470, -10], [470, 80]] },
  { id: 'Amber Road', from: 'valleyEast', to: 'beach', via: [[400, 235]] },
  { id: 'Coast Road', from: 'beach', to: 'town', via: [[255, 300], [150, 310], [40, 355], [-80, 335], [-190, 365], [-320, 330], [-410, 345], [-500, 300]] },
  { id: 'Heron Bridge', from: 'beach', to: 'harbour', via: [[430, 350], [500, 410], [570, 480], [635, 545]] },
  { id: 'Breakwater Road', from: 'harbour', to: 'brasshand', via: [[770, 582]] },
  { id: 'Tallow Lane', from: 'town', to: 'tallow', via: [[-640, 268], [-690, 252], [-735, 241], [-778, 246], [-815, 254]] },
  { id: 'Valley Trail', from: 'terrace', to: 'valleyEast', via: [[-380, 25], [-270, 70], [-140, 90], [0, 105], [130, 60], [250, 75], [340, 125]], dirt: true },
  { id: 'Cloud Stair', from: 'pass', to: 'cloudhook', via: [[112, -302], [168, -322], [232, -338], [288, -374], [303, -430], [272, -482], [214, -492], [168, -456], [160, -415]], dirt: true, foot: true },
];
/** Couriers' shortcuts: narrow tracks from one road to another. The blue line never mentions them. */
const CUTS = [
  { id: 'Long Grass Cut', from: ['Coast Road', 42], to: ['Valley Trail', 146] },
  { id: 'Kite Drop', from: ['Kite Descent', 78], to: ['Valley Trail', 186] },
  { id: 'Buffalo Track', from: ['Coast Road', 146], to: ['Valley Trail', 70] },
];
const SAMPLE_STEP = 4;
const BRIDGE_BELOW = 0.9;

function curvePoint(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  const blend = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
  return [blend(p0[0], p1[0], p2[0], p3[0]), blend(p0[1], p1[1], p2[1], p3[1])];
}

/** Evenly spaced points along a smooth curve through the control points. */
function sampleCurve(points) {
  const dense = [];
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i - 1] ?? points[i];
    const p3 = points[i + 2] ?? points[i + 1];
    for (let s = 0; s < 40; s++) dense.push(curvePoint(p0, points[i], points[i + 1], p3, s / 40));
  }
  dense.push(points.at(-1));
  let total = 0;
  for (let i = 1; i < dense.length; i++) total += Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]);
  const count = Math.max(2, Math.round(total / SAMPLE_STEP));
  const step = total / count;
  const out = [{ x: dense[0][0], z: dense[0][1] }];
  let travelled = 0;
  for (let i = 1; i < dense.length && out.length < count; i++) {
    const [ax, az] = dense[i - 1];
    const [bx, bz] = dense[i];
    const len = Math.hypot(bx - ax, bz - az);
    while (travelled + len >= out.length * step && out.length < count) {
      const t = (out.length * step - travelled) / len;
      out.push({ x: lerp(ax, bx, t), z: lerp(az, bz, t) });
    }
    travelled += len;
  }
  out.push({ x: dense.at(-1)[0], z: dense.at(-1)[1] });
  return { points: out, length: total };
}

export class RoadNetwork {
  constructor(field) {
    this.field = field;
    this.nodes = {};
    for (const [id, [x, z]] of Object.entries(NODES)) this.nodes[id] = { id, x, z, y: Math.max(2.4, this.averageGround(x, z)), links: [] };
    this.roads = ROADS.map((spec) => this.surveyRoad(spec));
    this.roads.push(...CUTS.map((cut) => this.surveyCut(cut)));
    this.carveInto(field);
    this.buildLookup();
  }

  averageGround(x, z) {
    let sum = 0;
    for (let a = 0; a < 8; a++) sum += this.field.sample(x + Math.cos(a * 0.785) * 14, z + Math.sin(a * 0.785) * 14);
    return sum / 8;
  }

  /** Lay a road's line, then smooth its height until a small van can climb it. */
  surveyRoad(spec) {
    const from = this.nodes[spec.from];
    const to = this.nodes[spec.to];
    const { points, length } = sampleCurve([[from.x, from.z], ...spec.via, [to.x, to.z]]);
    const last = points.length - 1;
    for (const p of points) {
      p.ground = this.field.sample(p.x, p.z);
      p.y = Math.max(2.4, p.ground);
    }
    points[0].y = from.y;
    points[last].y = to.y;
    for (let pass = 0; pass < 1100; pass++) {
      for (let i = 1; i < last; i++) points[i].y = Math.max(2.2, lerp(points[i].y, (points[i - 1].y + points[i + 1].y) / 2, 0.7));
    }
    this.raiseBridges(points, spec.id === 'Heron Bridge' ? 0.22 : 0.05);
    points.forEach((p, i) => {
      const a = points[Math.max(0, i - 1)];
      const b = points[Math.min(last, i + 1)];
      const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      p.dx = (b.x - a.x) / len;
      p.dz = (b.z - a.z) / len;
    });
    const road = { ...spec, points, length, halfWidth: spec.foot ? 1.3 : spec.dirt ? 2.6 : 3.7 };
    from.links.push({ road, to: to.id, forward: true });
    to.links.push({ road, to: from.id, forward: false });
    return road;
  }

  /** A shortcut joins two roads part way along, so it borrows their heights at both ends. */
  surveyCut({ id, from, to }) {
    const [a, b] = [from, to].map(([name, i]) => this.roads.find((r) => r.id === name).points[i]);
    const bow = 0.1;
    const [mx, mz] = [(a.x + b.x) / 2 - (b.z - a.z) * bow, (a.z + b.z) / 2 + (b.x - a.x) * bow];
    const { points, length } = sampleCurve([[a.x, a.z], [mx, mz], [b.x, b.z]]);
    const last = points.length - 1;
    points.forEach((p) => (p.y = p.ground = this.field.sample(p.x, p.z)));
    points[0].y = a.y;
    points[last].y = b.y;
    for (let pass = 0; pass < 500; pass++) for (let i = 1; i < last; i++) points[i].y = lerp(points[i].y, (points[i - 1].y + points[i + 1].y) / 2, 0.7);
    points.forEach((p, i) => {
      const [q, r] = [points[Math.max(0, i - 1)], points[Math.min(last, i + 1)]];
      const len = Math.hypot(r.x - q.x, r.z - q.z) || 1;
      Object.assign(p, { dx: (r.x - q.x) / len, dz: (r.z - q.z) / len });
    });
    return { id, points, length, halfWidth: 2.6, dirt: true, cut: true };
  }

  raiseBridges(points, arch) {
    let start = -1;
    points.forEach((p, i) => {
      const wet = p.ground < BRIDGE_BELOW;
      if (wet && start < 0) start = i;
      if ((!wet || i === points.length - 1) && start >= 0) {
        const span = i - start;
        if (span >= 6) {
          const lift = Math.min(9, span * arch);
          for (let k = start - 2; k <= i + 1; k++) {
            if (!points[k]) continue;
            const t = clamp((k - start + 2) / (span + 3));
            points[k].bridge = true;
            // Junctions stay level, or two bridges meeting there would leave a step.
            points[k].y += Math.sin(t * Math.PI) ** 1.3 * lift * clamp(Math.min(k, points.length - 1 - k) / 6);
          }
        }
        start = -1;
      }
    });
  }

  carveInto(field) {
    const nearest = new Float32Array(GRID * GRID).fill(1e9);
    const target = new Float32Array(GRID * GRID);
    const reach = 26;
    const shoulder = new Float32Array(GRID * GRID);
    for (const road of this.roads) {
      for (let i = 0; i < road.points.length - 1; i++) {
        const a = road.points[i];
        const b = road.points[i + 1];
        if (a.bridge && b.bridge) continue;
        field.forEachNear((a.x + b.x) / 2, (a.z + b.z) / 2, reach, (k, px, pz) => {
          const t = clamp(((px - a.x) * (b.x - a.x) + (pz - a.z) * (b.z - a.z)) / (SAMPLE_STEP * SAMPLE_STEP));
          const d = Math.hypot(px - lerp(a.x, b.x, t), pz - lerp(a.z, b.z, t));
          if (road.foot && d > 13) return;
          if (d < nearest[k]) {
            nearest[k] = d;
            shoulder[k] = road.foot ? 1 : 0;
            target[k] = lerp(a.y, b.y, t);
          }
        });
      }
    }
    for (let k = 0; k < nearest.length; k++) {
      if (nearest[k] < reach) field.data[k] = lerp(target[k], field.data[k], shoulder[k] ? smoothstep(2.8, 12, nearest[k]) : smoothstep(7.6, 24, nearest[k]));
    }
  }

  buildLookup() {
    this.cellSize = 30;
    this.lookup = new Map();
    this.roads.forEach((road) => {
      road.points.forEach((p, index) => {
        const key = `${Math.floor(p.x / this.cellSize)},${Math.floor(p.z / this.cellSize)}`;
        if (!this.lookup.has(key)) this.lookup.set(key, []);
        this.lookup.get(key).push({ road, index, p });
      });
    });
  }

  /** Closest road sample within about 30 metres, or null. */
  nearest(x, z) {
    const cx = Math.floor(x / this.cellSize);
    const cz = Math.floor(z / this.cellSize);
    let best = null;
    let bestD = Infinity;
    for (let j = -1; j <= 1; j++) {
      for (let i = -1; i <= 1; i++) {
        for (const entry of this.lookup.get(`${cx + i},${cz + j}`) ?? []) {
          const d = Math.hypot(entry.p.x - x, entry.p.z - z);
          if (d < bestD) {
            bestD = d;
            best = entry;
          }
        }
      }
    }
    return best ? { ...best, distance: bestD } : null;
  }

  /** Closest road sample at any distance. Footpaths only count for walkers. */
  nearestAnywhere(x, z, onFoot = false, cuts = true) {
    let best = null;
    for (const road of this.roads) {
      if ((road.foot && !onFoot) || (road.cut && !cuts)) continue;
      road.points.forEach((p, index) => {
        const distance = Math.hypot(p.x - x, p.z - z);
        if (!best || distance < best.distance) best = { road, index, p, distance };
      });
    }
    return best;
  }

  /** Every bridge's railings, as [x, z, half length, bearing, deck height], so the van cannot leave by the side. */
  highRails() {
    return this.roads.flatMap((road) => this.railsOf(road));
  }

  railsOf(road) {
    const rails = [];
    const others = this.roads.filter((r) => r !== road);
    // Where another road joins, the side stays open.
    const joins = (x, z, reach) => others.some((r) => r.points.some((o) => Math.hypot(o.x - x, o.z - z) < r.halfWidth + reach));
    road.points.slice(1).forEach((q, i) => {
      const p = road.points[i];
      if (!p.bridge || !q.bridge) return;
      for (const s of [-1, 1]) {
        const out = s * (road.halfWidth + 0.5);
        const [ax, az, bx, bz] = [p.x - p.dz * out, p.z + p.dx * out, q.x - q.dz * out, q.z + q.dx * out];
        if (joins((ax + bx) / 2, (az + bz) / 2, 3)) continue;
        rails.push([(ax + bx) / 2, (az + bz) / 2, Math.hypot(bx - ax, bz - az) / 2 + 0.2, Math.atan2(bx - ax, bz - az), Math.max(p.y, q.y)]);
      }
    });
    return rails;
  }

  /** Bridge deck height under a point, or null when there is no deck there. */
  deckHeight(x, z) {
    const near = this.nearest(x, z);
    if (!near || !near.p.bridge) return null;
    const { road, index, p } = near;
    const along = (x - p.x) * p.dx + (z - p.z) * p.dz;
    const across = Math.abs((x - p.x) * -p.dz + (z - p.z) * p.dx);
    if (across > road.halfWidth + 1.1) return null;
    const next = road.points[index + (along >= 0 ? 1 : -1)] ?? p;
    return lerp(p.y, next.y, clamp(Math.abs(along) / SAMPLE_STEP));
  }

  /** Shortest way by road: a list of points from near the start to near the goal. */
  findRoute(from, to, onFoot = false, offCut = true) {
    const here = offCut ? this.nearest(from.x, from.z) : null;
    if (here?.road.cut && here.distance < 9) return this.routeOffCut(here, to, onFoot);
    const a = this.nearestAnywhere(from.x, from.z, onFoot, false);
    const b = this.nearestAnywhere(to.x, to.z, onFoot, false);
    if (a.road === b.road) {
      const direct = Math.abs(a.index - b.index) * SAMPLE_STEP;
      if (direct < 500) return this.slicePoints(a.road, a.index, b.index);
    }
    const best = { [a.road.from]: a.index * SAMPLE_STEP, [a.road.to]: (a.road.points.length - 1 - a.index) * SAMPLE_STEP };
    const cameBy = {};
    const open = new Set(Object.keys(best));
    const closed = new Set();
    while (open.size) {
      const id = [...open].reduce((m, n) => (best[n] < best[m] ? n : m));
      open.delete(id);
      closed.add(id);
      for (const link of this.nodes[id].links) {
        if (link.road.foot && !onFoot) continue;
        const cost = best[id] + link.road.length * (link.road.dirt ? 1.25 : 1);
        if (!closed.has(link.to) && cost < (best[link.to] ?? Infinity)) {
          best[link.to] = cost;
          cameBy[link.to] = { id, link };
          open.add(link.to);
        }
      }
    }
    const viaFrom = best[b.road.from] + b.index * SAMPLE_STEP;
    const viaTo = best[b.road.to] + (b.road.points.length - 1 - b.index) * SAMPLE_STEP;
    let node = viaFrom <= viaTo ? b.road.from : b.road.to;
    let path = this.slicePoints(b.road, node === b.road.from ? 0 : b.road.points.length - 1, b.index);
    while (cameBy[node]) {
      const { id, link } = cameBy[node];
      const last = link.road.points.length - 1;
      path = this.slicePoints(link.road, link.forward ? 0 : last, link.forward ? last : 0).concat(path);
      node = id;
    }
    return this.slicePoints(a.road, a.index, node === a.road.from ? 0 : a.road.points.length - 1).concat(path);
  }

  /** On a shortcut the way leads out of whichever end is nearer the goal. */
  routeOffCut({ road, index }, to, onFoot) {
    const last = road.points.length - 1;
    const beyond = (end) => {
      const p = road.points[end];
      return this.slicePoints(road, index, end).concat(this.findRoute(p, to, onFoot, false));
    };
    const [one, two] = [beyond(0), beyond(last)];
    return one.length <= two.length ? one : two;
  }

  slicePoints(road, from, to) {
    const out = [];
    const step = to >= from ? 1 : -1;
    for (let i = from; i !== to + step; i += step) out.push(road.points[i]);
    return out;
  }
}

