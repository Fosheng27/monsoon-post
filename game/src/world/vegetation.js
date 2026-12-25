// Plants the isles: which plant grows where, drawn as instanced groves that thin out with distance.
import * as THREE from '../../vendor/three.module.min.js';
import { TAU, clamp } from '../core/mathTools.js';
import { materials } from '../core/materials.js';
import { noise, seededRandom } from '../core/random.js';
import { regionMask } from './islandShape.js';
import { PLANTS } from './plantShapes.js';
import { HALF_WORLD } from './regions.js';

const GROVE = 90;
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

export class Vegetation {
  constructor(field, roads, collision) {
    this.group = new THREE.Group();
    this.groves = [];
    const planted = this.plant(field, roads, collision);
    const shapes = {};
    for (const [kind, spec] of Object.entries(PLANTS)) shapes[kind] = [spec.make(true), spec.make(false)];
    for (const { kind, x, z, items } of planted.values()) {
      const meshes = shapes[kind].map((geometry, far) => {
        const mesh = new THREE.InstancedMesh(geometry, materials.foliage, items.length);
        items.forEach((item, i) => {
          mesh.setMatrixAt(i, item.matrix);
          mesh.setColorAt(i, item.color);
        });
        mesh.computeBoundingSphere();
        mesh.castShadow = !far;
        mesh.receiveShadow = !far;
        mesh.visible = false;
        this.group.add(mesh);
        return mesh;
      });
      this.groves.push({ x, z, spec: PLANTS[kind], meshes });
    }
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
        const kind = choosePlant(x, z, h, field.slope(x, z), random);
        if (!kind || !collision.isClear(x, z, 1)) continue;
        const road = roads.nearest(x, z);
        if (road && road.distance < road.road.halfWidth + (PLANTS[kind].trunk ? 3.6 : 2.2)) continue;
        const scale = 0.72 + random() * 0.6;
        turn.setFromEuler(euler.set((random() - 0.5) * 0.12, random() * TAU, (random() - 0.5) * 0.12));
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
    for (const g of this.groves) {
      const d = Math.hypot(g.x - eye.x, g.z - eye.z);
      const near = d < g.spec.near;
      g.meshes[0].visible = near;
      g.meshes[1].visible = !near && d < g.spec.far;
    }
  }
}
