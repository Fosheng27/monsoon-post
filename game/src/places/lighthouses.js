// The old lights: seven towers, their keepers' huts, and the beams that come back when a courier brings oil.
import * as THREE from '../../vendor/three.module.min.js';
import { drawKeepersHut, drawTower } from './towerShapes.js';
import { LIGHTHOUSES } from '../world/regions.js';
import { clamp, ease, lerp } from '../core/mathTools.js';
import { glowTexture, materials } from '../core/materials.js';
import { MeshBuilder } from '../core/meshBuilder.js';

/** How far a lit lamp keeps the storm away, in metres. */
export const LAMP_REACH = 480;
const PIECES = 14;

function beamMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uPower: { value: 0 } },
    // A fan seen from its edge would be a hard bright line, so it fades and leaves the other one to be seen.
    vertexShader: 'varying vec2 vAt; varying float vNear; void main() { vAt = uv; vec4 p = modelViewMatrix * vec4(position, 1.0); vNear = smoothstep(4.0, 45.0, -p.z) * smoothstep(0.0, 0.22, abs(dot(normalize(normalMatrix * normal), normalize(p.xyz)))); gl_Position = projectionMatrix * p; }',
    fragmentShader: `uniform float uPower; varying vec2 vAt; varying float vNear;
      void main() { float side = (pow(1.0 - abs(vAt.x * 2.0 - 1.0), 1.8) + pow(1.0 - abs(vAt.x * 2.0 - 1.0), 6.0) * 0.22); gl_FragColor = vec4(vec3(1.0, 0.87, 0.56) * uPower * vNear * side * pow(1.0 - vAt.y, 0.95), 1.0); }`,
  });
}

/** Two crossed fans per beam: cheap, and soft from every side. */
function beamGeometry(length, spread) {
  const position = [];
  const uv = [];
  const normal = [];
  const index = [];
  for (const dir of [1, -1]) {
    for (const plane of [0, 1]) {
      const p = (w, z) => (plane ? [0, w, z * dir] : [w, 0, z * dir]);
      // Cut into short lengths, or the soft edges would kink along the diagonal.
      for (let i = 0; i <= PIECES; i++) {
        const t = (i / PIECES) ** 2;
        const w = 0.8 + (spread - 0.8) * t;
        const k = position.length / 3;
        position.push(...p(-w, t * length), ...p(0, t * length), ...p(w, t * length));
        uv.push(0, t, 0.5, t, 1, t);
        for (let q = 0; q < 3; q++) normal.push(plane, 1 - plane, 0);
        if (i < PIECES) for (const j of [k, k + 1]) index.push(j, j + 1, j + 3, j + 3, j + 1, j + 4);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(normal, 3));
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
      b.at(-7.5, 0, 0.5, 0.35, () => drawKeepersHut(b, spec));
      const mesh = b.mesh(materials.solid);
      mesh.position.set(spec.x, spec.y, spec.z);
      mesh.rotation.y = toward;
      const beam = new THREE.Mesh(beamGeometry(spec.last ? 760 : 620, spec.last ? 58 : 46), beamMaterial());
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
    const strength = clamp(0.44 + night * 0.7 + gloom * 0.5);
    for (const t of this.towers) {
      t.glow = lerp(t.glow, t.lit ? 1 : 0, ease(0.9, dt));
      t.turn += dt * 0.34;
      t.beam.visible = t.lamp.visible = t.glow > 0.01;
      t.beam.rotation.y = t.turn;
      t.beam.material.uniforms.uPower.value = t.glow * strength * (0.95 + night * 0.35);
      const toEye = Math.atan2(eye.x - t.spec.x, eye.z - t.spec.z);
      const facing = Math.abs(Math.cos(toEye - t.turn)) ** 40;
      const distance = Math.hypot(eye.x - t.spec.x, eye.z - t.spec.z);
      t.lamp.scale.setScalar((9 + distance * 0.045) * (0.8 + facing * 1.3));
      t.lamp.material.opacity = t.glow * (0.45 + strength * 0.5);
    }
  }
}
