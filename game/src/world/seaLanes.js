// Finds a way by water: a coarse chart of depths, searched so the route rounds headlands instead of crossing them.
import { clamp } from '../core/mathTools.js';
import { HALF_WORLD, WORLD_SIZE } from './regions.js';

const CELL = 24;
const ACROSS = WORLD_SIZE / CELL;
const STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]];

export class SeaLanes {
  constructor(field) {
    this.cost = new Float32Array(ACROSS * ACROSS);
    for (let j = 0; j < ACROSS; j++) {
      for (let i = 0; i < ACROSS; i++) {
        let shallowest = -99;
        for (const [a, b] of [[0.5, 0.5], [0.1, 0.1], [0.9, 0.1], [0.1, 0.9], [0.9, 0.9]]) shallowest = Math.max(shallowest, field.sample((i + a) * CELL - HALF_WORLD, (j + b) * CELL - HALF_WORLD));
        this.cost[j * ACROSS + i] = shallowest > -0.7 ? 60 : shallowest > -2 ? 2.5 : 1;
      }
    }
  }

  cellOf(p) {
    const i = clamp(Math.floor((p.x + HALF_WORLD) / CELL), 0, ACROSS - 1);
    const j = clamp(Math.floor((p.z + HALF_WORLD) / CELL), 0, ACROSS - 1);
    return j * ACROSS + i;
  }

  centre(k) {
    return { x: ((k % ACROSS) + 0.5) * CELL - HALF_WORLD, z: (Math.floor(k / ACROSS) + 0.5) * CELL - HALF_WORLD };
  }

  /** Points from one place to another, keeping to deep water where there is any. */
  findRoute(from, to) {
    const [start, goal] = [this.cellOf(from), this.cellOf(to)];
    const [gi, gj] = [goal % ACROSS, Math.floor(goal / ACROSS)];
    const best = new Float32Array(ACROSS * ACROSS).fill(Infinity);
    const cameFrom = new Int32Array(ACROSS * ACROSS).fill(-1);
    const heap = [[0, start]];
    best[start] = 0;
    while (heap.length) {
      const [, k] = popLowest(heap);
      if (k === goal) break;
      const [i, j] = [k % ACROSS, Math.floor(k / ACROSS)];
      for (const [di, dj, length] of STEPS) {
        const [ni, nj] = [i + di, j + dj];
        if (ni < 0 || nj < 0 || ni >= ACROSS || nj >= ACROSS) continue;
        const n = nj * ACROSS + ni;
        const total = best[k] + length * this.cost[n];
        if (total >= best[n]) continue;
        best[n] = total;
        cameFrom[n] = k;
        push(heap, [total + Math.hypot(ni - gi, nj - gj), n]);
      }
    }
    const cells = [];
    for (let k = goal; k !== -1 && k !== start; k = cameFrom[k]) cells.unshift(k);
    return this.straighten([{ x: from.x, z: from.z }, ...cells.slice(0, -1).map((k) => this.centre(k)), { x: to.x, z: to.z }]);
  }

  /** Drop corners that open water makes unnecessary. */
  straighten(points) {
    const out = [points[0]];
    let i = 0;
    while (i < points.length - 1) {
      let j = points.length - 1;
      while (j > i + 1 && !this.isOpen(points[i], points[j])) j--;
      out.push(points[j]);
      i = j;
    }
    return out;
  }

  isOpen(a, b) {
    const steps = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / (CELL / 2));
    for (let s = 1; s < steps; s++) if (this.cost[this.cellOf({ x: a.x + ((b.x - a.x) * s) / steps, z: a.z + ((b.z - a.z) * s) / steps })] > 1.5) return false;
    return true;
  }
}

function push(heap, item) {
  let i = heap.push(item) - 1;
  while (i > 0) {
    const up = (i - 1) >> 1;
    if (heap[up][0] <= heap[i][0]) break;
    [heap[up], heap[i]] = [heap[i], heap[up]];
    i = up;
  }
}

function popLowest(heap) {
  const top = heap[0];
  const last = heap.pop();
  if (heap.length) {
    heap[0] = last;
    for (let i = 0; ;) {
      let low = i;
      for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c][0] < heap[low][0]) low = c;
      if (low === i) break;
      [heap[low], heap[i]] = [heap[i], heap[low]];
      i = low;
    }
  }
  return top;
}
