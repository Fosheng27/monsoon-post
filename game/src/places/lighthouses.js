// The old lights: seven towers, their keepers' huts, and the beams that come back when a courier brings oil.
import * as THREE from '../../vendor/three.module.min.js';
import { TAU, clamp, ease, lerp } from '../core/mathTools.js';
import { glowTexture, materials } from '../core/materials.js';
import { MeshBuilder } from '../core/meshBuilder.js';
import { LIGHTHOUSES } from '../world/regions.js';

function drawTower(b, spec, height) {
  const r = height * 0.115;
  b.tube(r * 1.7, r * 1.5, 3.2, '#a59a8c', { y: -2, sides: 14 });
  const bands = 6;
  for (let i = 0; i < bands; i++) {
    const t0 = i / bands;
    const t1 = (i + 1) / bands;
    b.tube(lerp(r * 1.25, r * 0.78, t0), lerp(r * 1.25, r * 0.78, t1), height / bands, i % 2 ? spec.stripe : '#fff4de', { y: 1 + t0 * height, sides: 16, dark: 0.06 });
  }
  const top = height + 1;
  b.tube(r * 1.25, r * 1.4, 0.5, '#3a3f49', { y: top, sides: 16 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    b.beam([Math.cos(a) * r * 1.3, top + 0.5, Math.sin(a) * r * 1.3], [Math.cos(a) * r * 1.3, top + 1.6, Math.sin(a) * r * 1.3], 0.05, '#3a3f49', { sides: 4 });
  }
  b.torus(r * 1.3, 0.07, '#3a3f49', { y: top + 1.6, rx: Math.PI / 2 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    b.beam([Math.cos(a) * r * 0.72, top + 0.4, Math.sin(a) * r * 0.72], [Math.cos(a) * r * 0.72, top + 3.6, Math.sin(a) * r * 0.72], 0.07, '#3a3f49', { sides: 4 });
  }
  b.cone(r * 1.05, 2.1, spec.stripe, { y: top + 3.5, sides: 12 });
  b.ball(0.35, '#ffd45e', { y: top + 5.8 });
  b.box(1.5, 2.5, 0.4, '#6b4430', { y: 0.6, z: r * 1.3 });
  b.box(1.9, 0.3, 0.9, spec.stripe, { y: 3.1, z: r * 1.35 });
  for (const [y, a] of [[0.32, 0.4], [0.55, 2.4], [0.78, 0.1]]) b.box(0.6, 1.1, 0.3, '#ffd27a', { y: y * height, x: Math.sin(a) * r * lerp(1.22, 0.8, y), z: Math.cos(a) * r * lerp(1.22, 0.8, y), ry: a, glow: 1.2 });
  return top + 1.9;
}

function beamMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uPower: { value: 0 } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uPower; varying vec2 vAt;
      void main() { float side = pow(1.0 - abs(vAt.x * 2.0 - 1.0), 2.2); gl_FragColor = vec4(vec3(1.0, 0.87, 0.56) * uPower * side * pow(1.0 - vAt.y, 1.25), 1.0); }`,
  });
}

/** Two crossed fans per beam: cheap, and soft from every side. */
function beamGeometry(length, spread) {
  const position = [];
  const uv = [];
  const index = [];
  for (const dir of [1, -1]) {
    for (const plane of [0, 1]) {
      const k = position.length / 3;
      const p = (w, z) => (plane ? [0, w, z * dir] : [w, 0, z * dir]);
      position.push(...p(-0.8, 0), ...p(0.8, 0), ...p(-spread, length), ...p(spread, length));
      uv.push(0, 0, 1, 0, 0, 1, 1, 1);
      index.push(k, k + 1, k + 2, k + 2, k + 1, k + 3);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

export class Lighthouses {
  constructor(world) {
    const glow = glowTexture();
    this.towers = LIGHTHOUSES.map((spec, i) => {
      const height = spec.last ? 38 : 25;
      const toward = Math.atan2(-spec.x, -spec.z);
      const b = new MeshBuilder();
      const lampY = drawTower(b, spec, height);
      b.at(-7.5, 0, 0.5, 0.35, () => {
        b.box(4.2, 3.6, 3.6, '#fff4de', { y: -1.2 });
        b.roof(5.2, 1.6, 4.8, spec.stripe, { y: 2.4 });
        b.box(1, 1.9, 0.1, '#6b4430', { y: 0.1, z: 1.8 });
        b.box(0.9, 0.9, 0.1, '#ffd27a', { x: 1.3, y: 0.9, z: 1.8, glow: 1.2 });
      });
      const mesh = b.mesh(materials.solid);
      mesh.position.set(spec.x, spec.y, spec.z);
      mesh.rotation.y = toward;
      const beam = new THREE.Mesh(beamGeometry(spec.last ? 700 : 540, spec.last ? 40 : 31), beamMaterial());
      beam.position.set(spec.x, spec.y + lampY, spec.z);
      beam.renderOrder = 4;
      beam.frustumCulled = false;
      const lamp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#ffdd96', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
      lamp.position.copy(beam.position);
      lamp.renderOrder = 4;
      world.scene.add(mesh, beam, lamp);
      world.collision.addPost(spec.x, spec.z, height * 0.115 * 1.5);
      const hut = { x: spec.x + Math.cos(toward) * -7.5 + Math.sin(toward) * 0.5, z: spec.z - Math.sin(toward) * -7.5 + Math.cos(toward) * 0.5 };
      world.collision.addWall(hut.x, hut.z, 2.2, 1.9, toward + 0.35);
      world.collision.keepClear(spec.x, spec.z, 24);
      // The lookout at the end of Tallow Lane keeps its view of the bay and the town.
      if (spec.id === 'tallow') for (const [x, z, r] of [[-770, 280, 24], [-732, 284, 27], [-690, 284, 20], [-655, 282, 12], [-800, 226, 18], [-820, 280, 22]]) world.collision.keepClear(x, z, r);
      const door = height * 0.115 * 1.3 + 2.2;
      return { spec, beam, lamp, glow: 0, lit: false, turn: i * 1.1, lampY: spec.y + lampY, height, door: { x: spec.x + Math.sin(toward) * door, z: spec.z + Math.cos(toward) * door }, facing: toward };
    });
  }

  byId(id) {
    return this.towers.find((t) => t.spec.id === id);
  }

  light(id, instantly = false) {
    const tower = this.byId(id);
    tower.lit = true;
    if (instantly) tower.glow = 1;
  }

  /** Beams are bright at night and in the rain, and a faint promise by day. */
  update(dt, night, gloom, eye) {
    const strength = clamp(0.24 + night * 0.76 + gloom * 0.4);
    for (const t of this.towers) {
      t.glow = lerp(t.glow, t.lit ? 1 : 0, ease(0.9, dt));
      t.turn += dt * 0.34;
      t.beam.visible = t.lamp.visible = t.glow > 0.01;
      t.beam.rotation.y = t.turn;
      t.beam.material.uniforms.uPower.value = t.glow * strength * (0.62 + night * 0.3);
      const toEye = Math.atan2(eye.x - t.spec.x, eye.z - t.spec.z);
      const facing = Math.abs(Math.cos(toEye - t.turn)) ** 40;
      const distance = Math.hypot(eye.x - t.spec.x, eye.z - t.spec.z);
      t.lamp.scale.setScalar((9 + distance * 0.045) * (0.8 + facing * 1.3));
      t.lamp.material.opacity = t.glow * (0.45 + strength * 0.5);
    }
  }
}
