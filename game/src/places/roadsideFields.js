// Work in the fields: sunflowers, cabbages, maize and lavender in rows beside the roads, somebody tending each, and sails out in the bay.
import * as THREE from '../../vendor/three.module.min.js';
import { TAU } from '../core/mathTools.js';
import { materials } from '../core/materials.js';
import { MeshBuilder } from '../core/meshBuilder.js';
import { seededRandom } from '../core/random.js';

/** road, sample, side in metres (minus is left), crop, half length and half depth of the plot. */
const PLOTS = [
  ['Coast Road', 68, 17, 'sunflower', 15, 7], ['Coast Road', 108, 17, 'cabbage', 13, 7], ['Coast Road', 160, 17, 'sunflower', 16, 7], ['Coast Road', 184, 17, 'lavender', 14, 7], ['Coast Road', 206, 16, 'maize', 13, 6],
  ['Rice Road', 26, 17, 'cabbage', 12, 7], ['Rice Road', 26, -17, 'sunflower', 12, 7], ['Heron Road', 62, 17, 'maize', 14, 7], ['Heron Road', 82, -17, 'sunflower', 13, 7], ['Amber Road', 26, 17, 'lavender', 14, 7],
  ['Valley Trail', 92, 15, 'sunflower', 14, 6], ['Valley Trail', 128, -15, 'cabbage', 13, 6], ['Valley Trail', 172, 15, 'lavender', 14, 6], ['Tallow Lane', 34, 16, 'sunflower', 11, 6], ['Fern Road', 40, 17, 'maize', 12, 6],
  ['Breakwater Road', 18, 16, 'cabbage', 9, 6], ['Kite Descent', 90, 16, 'lavender', 12, 6],
];
const SPACING = { sunflower: [1.5, 1.9], cabbage: [1.15, 1.5], maize: [0.95, 1.7], lavender: [0.95, 1.6] };
const SAILS = [[60, 560], [-90, 640], [420, 760], [560, 700], [150, 760], [-420, 560], [-560, 640], [980, 380], [900, 250], [700, -130], [780, -60], [-900, 60]];

const DRAW = {
  sunflower(b) {
    b.beam([0, 0, 0], [0.05, 1.75, 0], 0.045, '#6a9a3c', { sides: 4, sway: (p, up) => up * 0.05 });
    for (const s of [-1, 1]) b.ball(0.24, '#6fae45', { x: s * 0.22, y: 0.8 + s * 0.15, sy: 0.25, sz: 0.6, detail: 5 });
    b.tube(0.44, 0.44, 0.06, '#ffc21f', { x: 0.05, y: 1.75, z: 0.02, rx: 1.15, sides: 10, dark: 0, sway: 0.05 });
    b.tube(0.2, 0.2, 0.09, '#6b3f1f', { x: 0.05, y: 1.75, z: 0.03, rx: 1.15, sides: 8, dark: 0, sway: 0.05 });
  },
  cabbage(b) {
    b.ball(0.4, '#6fb553', { y: 0.12, sy: 0.6, detail: 6 });
    b.ball(0.26, '#c3e08a', { y: 0.27, sy: 0.75, detail: 6 });
  },
  maize(b) {
    b.beam([0, 0, 0], [0.04, 2, 0], 0.05, '#7fb04a', { sides: 4, sway: (p, up) => up * 0.06 });
    for (let i = 0; i < 4; i++) b.beam([0, 0.5 + i * 0.35, 0], [Math.cos(i * 2.2) * 0.55, 0.85 + i * 0.35, Math.sin(i * 2.2) * 0.55], 0.07, i % 2 ? '#8cc653' : '#72a942', { sides: 3, flat: 0.02, sway: 0.04 });
    b.beam([0.08, 1.1, 0.06], [0.14, 1.5, 0.1], 0.09, '#ffd04a', { sides: 5 });
  },
  lavender(b) {
    b.ball(0.34, '#7fa35e', { y: 0.1, sy: 0.7, detail: 5 });
    for (let i = 0; i < 5; i++) b.beam([Math.cos(i * 1.3) * 0.12, 0.2, Math.sin(i * 1.3) * 0.12], [Math.cos(i * 1.3) * 0.36, 0.78, Math.sin(i * 1.3) * 0.36], 0.06, i % 2 ? '#9a6be0' : '#b78cf2', { sides: 4, sway: 0.03 });
  },
};

function drawSail(b, cloth) {
  b.ball(1, '#8b5f3c', { y: 0.35, sx: 0.8, sy: 0.55, sz: 3.1, detail: 9 });
  b.box(1.2, 0.12, 4.4, '#d9b07a', { y: 0.62 });
  b.beam([0, 0.5, 0.5], [0, 7.4, 0.5], 0.09, '#7a5538', { sides: 5 });
  const sail = new THREE.BufferGeometry();
  sail.setAttribute('position', new THREE.Float32BufferAttribute([0, 7.2, 0.45, 0, 1.3, 0.45, 0.7, 1.4, -2.9, 0, 6.4, 0.6, 0, 1.2, 3, 0.4, 1.3, 0.7], 3));
  sail.computeVertexNormals();
  b.add(sail, cloth, { dark: 0, glow: -0.12 });
}

export class RoadsideFields {
  constructor(world) {
    this.world = world;
    this.random = seededRandom(5151);
    this.farmers = [];
    const spots = Object.fromEntries(Object.keys(DRAW).map((k) => [k, []]));
    const beds = new MeshBuilder();
    for (const plot of PLOTS) this.sow(plot, spots, beds);
    this.meshes = Object.entries(spots).filter(([, list]) => list.length).map(([crop, list]) => {
      const b = new MeshBuilder();
      DRAW[crop](b);
      const mesh = new THREE.InstancedMesh(b.geometry(), materials.foliage, list.length);
      list.forEach((m, i) => mesh.setMatrixAt(i, m));
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      world.scene.add(mesh);
      return mesh;
    });
    this.sails = SAILS.filter(([x, z]) => world.field.sample(x, z) < -3).map(([x, z], i) => {
      const b = new MeshBuilder();
      drawSail(b, ['#fff6e4', '#ff8a5a', '#ffd45e', '#9fe0d6'][i % 4]);
      const mesh = b.mesh(materials.fronds, { cast: false });
      world.scene.add(mesh);
      return { mesh, x, z, phase: i * 1.7 };
    });
  }

  sow([roadId, index, side, crop, halfLong, halfDeep], spots, beds) {
    const { roads, field, collision } = this.world;
    const road = roads.roads.find((r) => r.id === roadId);
    const p = road.points[Math.min(index, road.points.length - 1)];
    const turn = Math.atan2(p.dx, p.dz);
    const [cx, cz] = [p.x - p.dz * side, p.z + p.dx * side];
    const [along, across] = SPACING[crop];
    const pose = new THREE.Object3D();
    let sown = 0;
    for (let a = -halfLong; a <= halfLong; a += along) {
      for (let d = -halfDeep; d <= halfDeep; d += across) {
        const jitter = (this.random() - 0.5) * 0.25;
        const [x, z] = [cx + p.dx * a - p.dz * (d + jitter), cz + p.dz * a + p.dx * (d + jitter)];
        const near = roads.nearest(x, z);
        if (!collision.isClear(x, z, 0.6) || (near && near.distance < near.road.halfWidth + 3) || field.sample(x, z) < 1.4 || field.slope(x, z) > 0.42) continue;
        pose.position.set(x, field.sample(x, z) - 0.04, z);
        // Sunflowers look at the road, or nobody would see them smile.
        pose.rotation.y = crop === 'sunflower' ? turn + (side > 0 ? 1 : -1) * Math.PI / 2 * 1 + (this.random() - 0.5) * 0.7 : this.random() * TAU;
        pose.scale.setScalar(0.85 + this.random() * 0.35);
        pose.updateMatrix();
        spots[crop].push(pose.matrix.clone());
        sown++;
      }
    }
    if (sown < 30) return;
    this.farmers.push({ x: cx - p.dx * (halfLong + 1.8), z: cz - p.dz * (halfLong + 1.8), yaw: turn });
    collision.keepClear(cx, cz, Math.max(halfLong * 0.8, halfDeep) + 2);
    for (const s of [-0.62, 0.62]) collision.keepClear(cx + p.dx * halfLong * s, cz + p.dz * halfLong * s, halfDeep + 2.5);
  }

  update(time, eye) {
    const { water } = this.world;
    for (const s of this.sails) {
      const a = time * 0.035 + s.phase;
      const [x, z] = [s.x + Math.sin(a) * 34, s.z + Math.cos(a) * 34];
      s.mesh.visible = Math.hypot(x - eye.x, z - eye.z) < 1100;
      if (!s.mesh.visible) continue;
      s.mesh.position.set(x, water.heightAt(x, z) - 0.05, z);
      s.mesh.rotation.set(Math.sin(time * 0.8 + s.phase) * 0.04, a + Math.PI / 2, 0.08 + Math.sin(time * 0.6 + s.phase) * 0.05);
    }
  }
}
