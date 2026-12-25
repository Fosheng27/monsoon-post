// Plants the isles: which plant grows where, drawn as instanced groves that thin out with distance.
import * as THREE from '../../vendor/three.module.min.js';
import { TAU, clamp } from '../core/mathTools.js';
import { materials } from '../core/materials.js';
import { noise, seededRandom } from '../core/random.js';
import { regionMask } from './islandShape.js';
import { PLANTS } from './plantShapes.js';
import { HALF_WORLD } from './regions.js';

const GROVE = 90;
/** Far away, a block of groves is drawn as one stand, which saves hundreds of draw calls. */
const STAND = GROVE * 3;
const STAND_FROM = 340;
const SPACING = 7;

function choosePlant(x, z, h, slope, random) {
  const n = noise(x / 55, z / 55, 301);
  const r = random();
  if (h < 0.7) {
    if (h > -0.8 && regionMask('mangroves', x, z, 0.85, 1.1) > 0.4) return r < 0.4 + n * 0.3 ? 'mangrove' : null;
    return null;
  }
  if (slope > 0.75) return r < 0.07 ? 'boulder' : null;
  if (regionMask('harbour', x, z, 0.7, 1) > 0.4) return r < 0.02 ? 'palm' : null;
  if (regionMask('town', x, z, 0.5, 0.9) > 0.5) return r < 0.08 ? 'palm' : r < 0.14 ? 'hibiscus' : r > 0.975 ? 'flame' : null;
  if (regionMask('terraces', x, z, 0.75, 1.05) > 0.5) return r > 0.988 ? 'flame' : r < 0.04 ? 'palm' : r < 0.07 ? 'banana' : null;
  const jungle = regionMask('jungle', x, z, 0.6, 1.4);
  if (r < jungle * 0.8) return random() < 0.68 ? 'canopy' : random() < 0.5 ? 'banana' : 'palm';
  if (h > 110) return r < 0.03 ? 'boulder' : r < 0.06 ? 'shrub' : null;
  if (h > 48) return r < 0.12 + n * 0.25 ? 'casuarina' : r < 0.17 ? 'shrub' : r > 0.985 ? 'boulder' : null;
  if (h < 4.5) return r < 0.13 + n * 0.16 ? 'palm' : r > 0.985 ? 'boulder' : null;
  if (n > 0.12) return r < 0.42 ? (random() < 0.7 ? 'canopy' : 'casuarina') : r < 0.55 ? 'shrub' : null;
  if (r > 0.972) return 'flame';
  return r < 0.035 ? 'palm' : r < 0.1 ? 'shrub' : r < 0.125 ? 'hibiscus' : r < 0.14 ? 'boulder' : null;
}

/** Some plants give way to a cousin, decided by the spot alone so the rest of the planting stays put. */
function cousin(kind, x, z) {
  const chance = Math.abs(Math.sin(x * 12.9898 + z * 78.233) * 43758.5453) % 1;
  if (kind === 'canopy') return chance < 0.16 ? 'rain' : chance < 0.27 ? 'bamboo' : kind;
  if (kind === 'banana') return chance < 0.3 ? 'bamboo' : kind;
  if (kind === 'casuarina') return chance < 0.12 ? 'rain' : kind;
  return kind;
}

export class Vegetation {
  constructor(field, roads, collision) {
    this.group = new THREE.Group();
    this.groves = [];
    /** Below 1, detailed trees (the ones that cast shadows) start closer to the camera. */
    this.detail = 1;
    const planted = this.plant(field, roads, collision);
    const shapes = {};
    for (const [kind, spec] of Object.entries(PLANTS)) {
      const far = spec.make(false);
      shapes[kind] = [spec.make(true), far, spec.distant?.() ?? far];
    }
    this.stands = new Map();
    for (const { kind, x, z, items } of planted.values()) {
      const [i, j] = [Math.floor(x / STAND), Math.floor(z / STAND)];
      const key = `${kind}/${i}/${j}`;
      if (!this.stands.has(key)) this.stands.set(key, { x: (i + 0.5) * STAND, z: (j + 0.5) * STAND, spec: PLANTS[kind], geometry: shapes[kind][2], items: [], isShown: false });
      const stand = this.stands.get(key);
      stand.items.push(...items);
      this.groves.push({ x, z, spec: PLANTS[kind], stand, meshes: [this.instances(shapes[kind][0], items, true, PLANTS[kind].fronds), this.instances(shapes[kind][1], items, false, PLANTS[kind].fronds)] });
    }
    for (const stand of this.stands.values()) {
      // Shuffled, so that drawing only part of a stand thins it evenly.
      const step = stand.items.length % 7 ? 7 : 11;
      const mixed = stand.items.map((_, i) => stand.items[(i * step) % stand.items.length]);
      stand.mesh = this.instances(stand.geometry, stand.items.length % step ? mixed : stand.items, false, stand.spec.fronds);
    }
  }

  instances(geometry, items, near, fronds) {
    const mesh = new THREE.InstancedMesh(geometry, fronds ? materials.fronds : materials.foliage, items.length);
    items.forEach((item, i) => {
      mesh.setMatrixAt(i, item.matrix);
      mesh.setColorAt(i, item.color);
    });
    mesh.computeBoundingSphere();
    mesh.castShadow = mesh.receiveShadow = near;
    mesh.visible = false;
    this.group.add(mesh);
    return mesh;
  }

  plant(field, roads, collision) {
    const random = seededRandom(4242);
    const planted = new Map();
    const turn = new THREE.Quaternion();
    const euler = new THREE.Euler();
    const size = new THREE.Vector3();
    const at = new THREE.Vector3();
    for (let gz = -HALF_WORLD; gz < HALF_WORLD; gz += SPACING) {
      for (let gx = -HALF_WORLD; gx < HALF_WORLD; gx += SPACING) {
        const x = gx + random() * SPACING;
        const z = gz + random() * SPACING;
        const h = field.sample(x, z);
        if (h < -0.8) continue;
        const kind = cousin(choosePlant(x, z, h, field.slope(x, z), random), x, z);
        if (!kind || !collision.isClear(x, z, 1)) continue;
        const road = roads.nearest(x, z);
        if (road && road.distance < road.road.halfWidth + (PLANTS[kind].trunk ? 3.6 : 2.2)) continue;
        const scale = kind === 'boulder' ? 0.45 + random() * 1.25 : 0.7 + random() * 0.68;
        // Palms lean with the sea wind, everything else stands nearly straight.
        const lean = kind === 'palm' ? 0.34 : kind === 'boulder' ? 0.7 : 0.14;
        turn.setFromEuler(euler.set((random() - 0.5) * lean, random() * TAU, (random() - 0.5) * lean));
        const matrix = new THREE.Matrix4().compose(at.set(x, h, z), turn, size.set(scale, scale * (0.9 + random() * 0.25), scale));
        const warm = 0.88 + random() * 0.24;
        const color = new THREE.Color(clamp(warm + random() * 0.28 - 0.04, 0, 1.3), warm, warm * (0.8 + random() * 0.2));
        const key = `${kind}/${Math.floor(x / GROVE)}/${Math.floor(z / GROVE)}`;
        if (!planted.has(key)) {
          planted.set(key, { kind, x: (Math.floor(x / GROVE) + 0.5) * GROVE, z: (Math.floor(z / GROVE) + 0.5) * GROVE, items: [] });
        }
        planted.get(key).items.push({ matrix, color });
        if (PLANTS[kind].trunk) collision.addPost(x, z, PLANTS[kind].trunk * scale, h - 2, h + (kind === 'boulder' ? 1.1 * scale : 9));
      }
    }
    return planted;
  }

  update(eye) {
    for (const s of this.stands.values()) {
      const d = Math.hypot(s.x - eye.x, s.z - eye.z);
      s.isShown = d > STAND_FROM;
      s.mesh.visible = s.isShown && d < s.spec.far;
      s.mesh.count = Math.ceil(s.items.length * (1 - 0.5 * clamp((d - 450) / 450)));
    }
    for (const g of this.groves) {
      const d = Math.hypot(g.x - eye.x, g.z - eye.z);
      const near = d < g.spec.near * this.detail;
      g.meshes[0].visible = near;
      g.meshes[1].visible = !near && !g.stand.isShown && d < g.spec.far;
    }
  }
}
