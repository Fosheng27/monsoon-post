// Lost glass fishing floats: small bright reasons to leave the road.
import * as THREE from '../../vendor/three.module.min.js';
import { materials } from '../core/materials.js';
import { MeshBuilder } from '../core/meshBuilder.js';
import { seededRandom } from '../core/random.js';
import { REGIONS } from '../world/regions.js';

export const FLOAT_COUNT = 36;
const NET = { sides: 3, segments: 14 };
const SEEN_FROM = 150;

export class GlassFloats {
  constructor(world) {
    this.spots = this.scatter(world);
    const b = new MeshBuilder();
    b.ball(0.42, '#5fe3d0', { glow: -0.75, dark: 0, detail: 9 });
    b.torus(0.43, 0.035, '#ffe6ae', NET);
    b.torus(0.43, 0.035, '#ffe6ae', { ...NET, ry: Math.PI / 2 });
    b.torus(0.43, 0.035, '#ffe6ae', { ...NET, rx: Math.PI / 2 });
    this.mesh = new THREE.InstancedMesh(b.geometry(), materials.solid, FLOAT_COUNT);
    this.mesh.frustumCulled = false;
    world.scene.add(this.mesh);
    this.matrix = new THREE.Matrix4();
  }

  scatter({ field, roads, collision }) {
    const random = seededRandom(515);
    const spots = [];
    for (let tries = 0; spots.length < FLOAT_COUNT && tries < 9000; tries++) {
      const r = REGIONS[spots.length % REGIONS.length];
      const wild = spots.length >= 24;
      const x = wild ? (random() - 0.5) * 2100 : r.x + (random() - 0.5) * r.radius * 2.2;
      const z = wild ? (random() - 0.5) * 2100 : r.z + (random() - 0.5) * r.radius * 2.2;
      const h = field.sample(x, z);
      if (h < 0.5 || field.slope(x, z) > 0.8 || !collision.isClear(x, z, 1.5) || roads.nearestAnywhere(x, z).distance < 14) continue;
      if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < 70)) continue;
      spots.push({ x, z, y: h + 1.1 });
      collision.keepClear(x, z, 2);
    }
    return spots;
  }

  update(game, time) {
    const { journey } = game;
    const p = game.body.position;
    let shown = 0;
    this.spots.forEach((s, i) => {
      if (journey.floats.includes(i) || Math.hypot(s.x - p.x, s.z - p.z) > SEEN_FROM) return;
      if (Math.hypot(s.x - p.x, s.z - p.z) < 2.6 && Math.abs(s.y - p.y - 1) < 3) {
        journey.floats.push(i);
        journey.coins += 4;
        game.rewards.add(15, 'glass float');
        game.audio.chime('float');
        game.ui.hud.toast(`Glass float ${journey.floats.length} of ${FLOAT_COUNT}   +4 coins`, 'good');
      }
      this.matrix.makeRotationY(time + i).setPosition(s.x, s.y + Math.sin(time * 2 + i) * 0.15, s.z);
      this.mesh.setMatrixAt(shown++, this.matrix);
    });
    this.mesh.count = shown;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
