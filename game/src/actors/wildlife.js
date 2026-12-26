// Gulls over the shore, fireflies in the jungle, painted boats at their moorings, and island traffic on the ring road.
import * as THREE from '../../vendor/three.module.min.js';
import { ease, turnToward } from '../core/mathTools.js';
import { materials, worldUniforms } from '../core/materials.js';
import { MeshBuilder } from '../core/meshBuilder.js';
import { drawBoat } from './boat.js';

const FLOCKS = [[-600, 420], [330, 440], [760, 700], [640, -230], [-255, 800], [620, -800]];

export class Gulls {
  constructor(scene) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([
      0, 0, 0.5, -0.12, 0, -0.35, 0.12, 0, -0.35, 0, 0.02, 0.2, 0, 0.02, -0.2, -1.25, 0.05, -0.18, 0, 0.02, -0.2, 0, 0.02, 0.2, 1.25, 0.05, -0.18,
    ], 3));
    const material = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide });
    material.onBeforeCompile = (s) => {
      s.uniforms.uTime = worldUniforms.uTime;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += abs(position.x) * 0.55 * sin(uTime * 7.0 + instanceMatrix[3].x * 0.7);');
    };
    this.count = FLOCKS.length * 9;
    this.mesh = new THREE.InstancedMesh(g, material, this.count);
    this.mesh.frustumCulled = false;
    this.material = material;
    this.matrix = new THREE.Matrix4();
    scene.add(this.mesh);
  }

  /** storm: 1 when whoever is looking stands in the rain. No gull flies in that. */
  update(time, night, storm) {
    this.mesh.visible = storm < 0.6;
    for (let i = 0; i < this.count; i++) {
      const [x, z] = FLOCKS[i % FLOCKS.length];
      const a = time * (0.13 + (i % 5) * 0.02) + i * 1.9;
      const r = 26 + (i % 7) * 9;
      this.matrix.makeRotationY(-a).setPosition(x + Math.cos(a) * r, 20 + (i % 6) * 4 + Math.sin(time * 0.4 + i) * 3, z + Math.sin(a) * r);
      this.mesh.setMatrixAt(i, this.matrix);
    }
    this.material.color.setScalar(1 - night * 0.65);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

export class Fireflies {
  constructor(scene, field) {
    const position = [];
    for (let i = 0; i < 420; i++) {
      const jungle = i < 300;
      const x = (jungle ? -350 : 545) + (Math.random() - 0.5) * 260;
      const z = (jungle ? -420 : -210) + (Math.random() - 0.5) * 260;
      position.push(x, Math.max(0, field.sample(x, z)) + 0.8 + Math.random() * 4, z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
    const material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uTime: worldUniforms.uTime, uNight: worldUniforms.uNight },
      vertexShader: `uniform float uTime; varying float vBlink;
        void main() {
          vec3 p = position + vec3(sin(uTime * 0.7 + position.z), sin(uTime * 0.9 + position.x) * 0.6, cos(uTime * 0.6 + position.x)) * 1.6;
          vBlink = pow(0.5 + 0.5 * sin(uTime * 2.0 + position.x * 3.0), 3.0);
          vec4 mv = viewMatrix * vec4(p, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = min(14.0, 130.0 / -mv.z);
        }`,
      fragmentShader: 'uniform float uNight; varying float vBlink; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(1.0, 0.9, 0.4) * smoothstep(0.5, 0.0, d) * vBlink * uNight * 1.6, 1.0); }',
    });
    this.points = new THREE.Points(g, material);
    this.points.frustumCulled = false;
    scene.add(this.points);
  }
}

export class MooredBoats {
  constructor(world, water) {
    this.water = water;
    const paints = [['#d9483b', '#fff1d2', '#f4b52e'], ['#3b6ea5', '#ffd45e', null], ['#f4b52e', '#2b8f8a', '#fff1d2'], ['#fff1d2', '#d9483b', '#3b6ea5']];
    const shapes = paints.map(([hull, trim, canopy]) => {
      const b = new MeshBuilder();
      drawBoat(b, { hull, trim, canopy, motor: false });
      return b.geometry();
    });
    this.boats = world.moorings.filter((m) => world.field.sample(m.x, m.z) < -0.5).map((m, i) => {
      const mesh = new THREE.Mesh(shapes[i % shapes.length], materials.solid);
      mesh.castShadow = true;
      mesh.rotation.y = m.yaw;
      mesh.position.set(m.x, 0, m.z);
      world.scene.add(mesh);
      world.collision.addPost(m.x, m.z, 1.8, -5, 2);
      return mesh;
    });
  }

  update(time, eye) {
    this.boats.forEach((m, i) => {
      m.visible = m.position.distanceTo(eye) < 500;
      if (!m.visible) return;
      m.position.y = this.water.heightAt(m.position.x, m.position.z);
      m.rotation.z = Math.sin(time * 0.9 + i) * 0.05;
      m.rotation.x = Math.sin(time * 0.7 + i * 2) * 0.03;
    });
  }
}

const RING = ['Rice Road', 'Fern Road', 'Cloud Climb', 'Kite Descent', 'Heron Road', 'Amber Road', 'Coast Road'];

function drawTruck(b, paint, load) {
  b.box(1.7, 0.5, 4, '#33383f', { y: 0.4 });
  b.box(1.75, 1.3, 1.4, paint, { y: 0.75, z: 1.2 });
  b.box(1.5, 0.55, 1.45, '#24414f', { y: 1.35, z: 1.22, dark: -0.4 });
  b.box(1.8, 0.16, 1.55, paint, { y: 2, z: 1.15 });
  b.box(1.8, 0.7, 2.4, paint, { y: 0.8, z: -0.8, dark: 0.3 });
  for (let i = 0; i < 5; i++) b.rock(0.5, load, { x: (i % 2) - 0.5, y: 1.6 + (i % 3) * 0.12, z: -1.6 + i * 0.4, seed: i % 3 });
  for (const x of [-0.8, 0.8]) for (const z of [1.2, -1.2]) b.tube(0.36, 0.36, 0.24, '#26262b', { x: x + 0.12, y: 0.36, z, rz: Math.PI / 2 });
  for (const x of [-0.55, 0.55]) {
    b.ball(0.15, '#fff3b8', { x, y: 1, z: 1.92, glow: 2 });
    b.box(0.2, 0.15, 0.05, '#d3222a', { x, y: 0.95, z: -2.02, glow: 1.4 });
  }
}

export class IslandTraffic {
  constructor(world) {
    this.world = world;
    this.lane = RING.flatMap((id) => world.roads.roads.find((r) => r.id === id).points.slice(0, -1));
    this.trucks = [['#4f9a6a', '#e8cf8a'], ['#3b6ea5', '#f2a33a'], ['#f4b52e', '#7cc04a'], ['#e9e2d0', '#e4573d'], ['#6a55b8', '#e8cf8a'], ['#d98a5a', '#7cc04a'], ['#2b8f8a', '#f2a33a'], ['#a8432f', '#e8cf8a']].map(([paint, load], i) => {
      const b = new MeshBuilder();
      drawTruck(b, paint, load);
      const mesh = b.mesh(materials.solid);
      world.scene.add(mesh);
      return { mesh, at: (i / 8) * this.lane.length + 40, speed: 0, held: 0, aside: 0, way: i % 2 ? 1 : -1, x: 0, z: 0, yaw: 0 };
    });
  }

  /** Nobody hauls coconuts through a race: trucks near here carry on from the far side of the island. */
  clearRoad({ x, z }, reach) {
    for (const t of this.trucks) if (Math.hypot(t.x - x, t.z - z) < reach) t.at += this.lane.length / 2;
  }

  update(dt, van, body, scooters = []) {
    if (this.parked) {
      for (const t of this.trucks) t.mesh.visible = false;
      return;
    }
    const n = this.lane.length;
    for (const t of this.trucks) {
      const i = Math.floor(t.at);
      const p = this.lane[((i % n) + n) % n];
      const q = this.lane[(((i + t.way) % n) + n) % n];
      const f = t.way > 0 ? t.at - i : 1 - (t.at - i);
      const base = t.way > 0 ? p : this.lane[(((i + 1) % n) + n) % n];
      const next = t.way > 0 ? q : p;
      const yaw = Math.atan2(next.x - base.x, next.z - base.z);
      t.yaw = turnToward(t.yaw, yaw, ease(6, dt));
      t.x = base.x + (next.x - base.x) * f - Math.cos(yaw) * (1.8 + t.aside * 2.7);
      t.z = base.z + (next.z - base.z) * f + Math.sin(yaw) * (1.8 + t.aside * 2.7);
      const blocked = [van.position, body].some((o) => {
        const ahead = (o.x - t.x) * Math.sin(yaw) + (o.z - t.z) * Math.cos(yaw);
        const side = (o.x - t.x) * Math.cos(yaw) - (o.z - t.z) * Math.sin(yaw);
        return ahead > 0 && ahead < 12 && Math.abs(side) < 2.4;
      });
      // Nose to nose for a moment: the truck gives way, pulls onto the verge and creeps past.
      t.held = blocked ? t.held + dt : Math.max(0, t.held - dt * 0.5);
      const ramp = this.world.collision.ramps.some((r) => Math.abs(r.x - t.x) < 20 && Math.abs(r.z - t.z) < 20);
      const wild = scooters.some((r) => Math.abs(r.x - t.x) < 45 && Math.abs(r.z - t.z) < 45);
      t.aside += ((t.held > 0.8 || ramp || wild ? 1 : 0) - t.aside) * ease(1.6, dt);
      const pace = !blocked ? 13 : t.held > 0.8 && t.aside > 0.75 ? 3.5 : 0;
      t.speed += (pace - t.speed) * ease(blocked ? 4 : 0.8, dt);
      t.at += (t.way * t.speed * dt) / 4;
      const y = this.world.collision.groundAt(t.x, t.z, 1e5);
      const lift = this.world.collision.groundAt(t.x + Math.sin(yaw) * 1.5, t.z + Math.cos(yaw) * 1.5, 1e5) - this.world.collision.groundAt(t.x - Math.sin(yaw) * 1.5, t.z - Math.cos(yaw) * 1.5, 1e5);
      t.mesh.visible = Math.hypot(t.x - body.x, t.z - body.z) < 480;
      t.mesh.position.set(t.x, y, t.z);
      t.mesh.rotation.set(-Math.atan2(lift, 3), t.yaw, 0, 'YXZ');
      this.pushApart(t, van);
    }
  }

  pushApart(t, van) {
    const dx = van.position.x - t.x;
    const dz = van.position.z - t.z;
    const d = Math.hypot(dx, dz);
    if (d > 2.7 || d < 0.01) return;
    const [nx, nz] = [dx / d, dz / d];
    van.position.x += nx * (2.7 - d);
    van.position.z += nz * (2.7 - d);
    const into = van.velocity.x * nx + van.velocity.z * nz;
    if (into < 0) {
      van.velocity.x -= into * nx * 1.4;
      van.velocity.z -= into * nz * 1.4;
      if (into < -2.5) van.onBump?.(-into);
    }
    t.speed *= 0.3;
  }
}
