// What stops you and what holds you up: tree and wall colliders, docks, decks and bridges over the terrain.
const CELL = 24;

export class CollisionWorld {
  constructor(field, roads) {
    this.field = field;
    this.roads = roads;
    this.solids = new Map();
    this.decks = new Map();
    this.keepOuts = [];
    this.ramps = [];
  }

  insert(map, item, reach) {
    const [i0, i1] = [Math.floor((item.x - reach) / CELL), Math.floor((item.x + reach) / CELL)];
    const [j0, j1] = [Math.floor((item.z - reach) / CELL), Math.floor((item.z + reach) / CELL)];
    for (let j = j0; j <= j1; j++) {
      for (let i = i0; i <= i1; i++) {
        const key = i * 4096 + j;
        if (!map.has(key)) map.set(key, []);
        map.get(key).push(item);
      }
    }
    return item;
  }

  /** Take away something that was only there for a while. */
  remove(map, item) {
    for (const list of map.values()) {
      const i = list.indexOf(item);
      if (i >= 0) list.splice(i, 1);
    }
  }

  near(map, x, z) {
    return map.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) ?? [];
  }

  addPost(x, z, r, bottom = -50, top = 500) {
    return this.insert(this.solids, { x, z, r, bottom, top }, r + 2);
  }

  addWall(x, z, halfW, halfD, turn, bottom = -50, top = 500) {
    this.insert(this.solids, { x, z, halfW, halfD, sin: Math.sin(turn), cos: Math.cos(turn), bottom, top }, Math.hypot(halfW, halfD) + 2);
  }

  /** A platform you can stand on. rise tilts it along its own depth. */
  addDeck(x, z, halfW, halfD, turn, y, rise = 0) {
    return this.insert(this.decks, { x, z, halfW, halfD, sin: Math.sin(turn), cos: Math.cos(turn), y, rise }, Math.hypot(halfW, halfD) + 1);
  }

  /** Ask plants to leave a circle clear. */
  keepClear(x, z, r) {
    this.keepOuts.push({ x, z, r });
  }

  isClear(x, z, margin = 0) {
    return !this.keepOuts.some((k) => Math.abs(k.x - x) < k.r + margin && Math.hypot(k.x - x, k.z - z) < k.r + margin);
  }

  /** Highest surface a body at height y can stand on. */
  groundAt(x, z, y = 1e6, stepUp = 0.9) {
    let best = this.field.sample(x, z);
    const bridge = this.roads.deckHeight(x, z);
    if (bridge !== null && bridge <= y + stepUp + 0.6) best = Math.max(best, bridge);
    for (const d of this.near(this.decks, x, z)) {
      const dx = x - d.x;
      const dz = z - d.z;
      const u = dx * d.cos - dz * d.sin;
      const v = dx * d.sin + dz * d.cos;
      if (Math.abs(u) > d.halfW || Math.abs(v) > d.halfD) continue;
      const top = d.y + d.rise * (v / d.halfD);
      if (top <= y + stepUp && top > best) best = top;
    }
    return best;
  }

  /** Push a circle out of anything solid. Returns the push direction, the depth and whether it was only a post or a trunk; or null. */
  resolve(position, radius, height = 1.6) {
    let hit = null;
    for (const s of this.near(this.solids, position.x, position.z)) {
      if (position.y > s.top || position.y + height < s.bottom) continue;
      const dx = position.x - s.x;
      const dz = position.z - s.z;
      let nx;
      let nz;
      let depth;
      if (s.r !== undefined) {
        const d = Math.hypot(dx, dz) || 0.001;
        depth = s.r + radius - d;
        if (depth <= 0) continue;
        nx = dx / d;
        nz = dz / d;
      } else {
        const u = dx * s.cos - dz * s.sin;
        const v = dx * s.sin + dz * s.cos;
        const cu = Math.max(-s.halfW, Math.min(s.halfW, u));
        const cv = Math.max(-s.halfD, Math.min(s.halfD, v));
        let pu = u - cu;
        let pv = v - cv;
        const d = Math.hypot(pu, pv);
        if (d >= radius) continue;
        if (d < 0.001) {
          const [eu, ev] = [s.halfW - Math.abs(u), s.halfD - Math.abs(v)];
          depth = Math.min(eu, ev) + radius;
          pu = eu < ev ? Math.sign(u) || 1 : 0;
          pv = eu < ev ? 0 : Math.sign(v) || 1;
        } else {
          depth = radius - d;
          pu /= d;
          pv /= d;
        }
        nx = pu * s.cos + pv * s.sin;
        nz = -pu * s.sin + pv * s.cos;
      }
      position.x += nx * depth;
      position.z += nz * depth;
      if (!hit || depth > hit.depth) hit = { nx, nz, depth, slim: s.r < 0.8 };
    }
    return hit;
  }

  /** Is a trunk or a wall in the way between two points, not counting the last few metres? Leaves count as wide trunks near the eye. */
  blocks(eye, to, shy) {
    const [dx, dz] = [to.x - eye.x, to.z - eye.z];
    const far = Math.hypot(dx, dz) || 1;
    for (let d = 0; d < far - shy; d += 0.4) {
      const [x, z] = [eye.x + (dx * d) / far, eye.z + (dz * d) / far];
      for (const s of this.near(this.solids, x, z)) {
        if (eye.y > s.top || eye.y < s.bottom) continue;
        const room = d < 2 ? 1.3 : 0.25;
        if (s.r !== undefined) {
          if (Math.hypot(x - s.x, z - s.z) < s.r + room) return true;
          continue;
        }
        const u = (x - s.x) * s.cos - (z - s.z) * s.sin;
        const v = (x - s.x) * s.sin + (z - s.z) * s.cos;
        if (Math.abs(u) < s.halfW + 0.3 && Math.abs(v) < s.halfD + 0.3) return true;
      }
    }
    return false;
  }

  /** How far a ray along the ground travels before something tall blocks it, up to max. */
  clearDistance(x, y, z, dx, dz, max) {
    for (let t = 0.2; t < max; t += 0.35) {
      const px = x + dx * t;
      const pz = z + dz * t;
      for (const s of this.near(this.solids, px, pz)) {
        if (s.r !== undefined || y > s.top || y < s.bottom) continue;
        const u = (px - s.x) * s.cos - (pz - s.z) * s.sin;
        const v = (px - s.x) * s.sin + (pz - s.z) * s.cos;
        if (Math.abs(u) < s.halfW + 0.3 && Math.abs(v) < s.halfD + 0.3) return t - 0.3;
      }
    }
    return max;
  }
}
