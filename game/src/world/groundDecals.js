// Soft patches laid on the ground: shade under houses, people and the van, and lamplight on the road at night.
import * as THREE from '../../vendor/three.module.min.js';
import { worldUniforms } from '../core/materials.js';

const GRID = 6;
const WALKERS = 14;

function patchMaterial(fragment, options) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5, ...options,
    uniforms: { uNight: worldUniforms.uNight },
    vertexShader: `attribute vec2 style; varying vec2 vAt; varying vec2 vStyle; varying float vFar;
      void main() {
        vAt = uv; vStyle = style;
        #ifdef USE_INSTANCING
          vec4 eye = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        #else
          vec4 eye = modelViewMatrix * vec4(position, 1.0);
        #endif
        vFar = smoothstep(420.0, 160.0, length(eye.xyz));
        gl_Position = projectionMatrix * eye;
      }`,
    fragmentShader: `uniform float uNight; varying vec2 vAt; varying vec2 vStyle; varying float vFar; void main() { ${fragment} }`,
  });
}

const SHADE = `vec2 q = max(abs(vAt) - vStyle.x, 0.0) / (1.0 - vStyle.x);
  float soft = 1.0 - smoothstep(0.0, 1.0, length(q));
  gl_FragColor = vec4(0.03, 0.05, 0.12, soft * vStyle.y * vFar);`;
const GLOW = `float r = length(vAt);
  float pool = pow(max(1.0 - r, 0.0), 1.5);
  gl_FragColor = vec4(vec3(1.0, 0.62, 0.24) * pool * vStyle.y * uNight * 0.62 * vFar, 1.0);`;

/** One mesh of many small grids, each draped over the ground it lies on. */
function drape(field, patches, lift, styleOf) {
  const position = [];
  const uv = [];
  const style = [];
  const index = [];
  for (const p of patches) {
    const start = position.length / 3;
    const [sin, cos] = [Math.sin(p.turn), Math.cos(p.turn)];
    for (let j = 0; j <= GRID; j++) {
      for (let i = 0; i <= GRID; i++) {
        const [u, v] = [(i / GRID) * 2 - 1, (j / GRID) * 2 - 1];
        const x = p.x + cos * u * p.halfW + sin * v * p.halfD;
        const z = p.z - sin * u * p.halfW + cos * v * p.halfD;
        position.push(x, field.sample(x, z) + lift, z);
        uv.push(u, v);
        style.push(...styleOf(p));
        if (i === GRID || j === GRID) continue;
        const a = start + j * (GRID + 1) + i;
        index.push(a, a + GRID + 1, a + 1, a + 1, a + GRID + 1, a + GRID + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('style', new THREE.Float32BufferAttribute(style, 2));
  g.setIndex(index);
  return g;
}

export class GroundDecals {
  constructor(world) {
    const { scene, field, footprints, lamps } = world;
    const shade = new THREE.Mesh(drape(field, footprints, 0.07, (p) => [p.core, 0.5]), patchMaterial(SHADE));
    const land = lamps.filter((l) => field.sample(l.x, l.z) > 0.6);
    this.pools = new THREE.Mesh(drape(field, land, 0.16, (p) => [0, p.power]), patchMaterial(GLOW, { blending: THREE.AdditiveBlending }));
    shade.renderOrder = 1;
    this.pools.renderOrder = 2;
    this.walkers = this.buildWalkers();
    scene.add(shade, this.pools, this.walkers);
    this.field = field;
    this.matrix = new THREE.Matrix4();
    this.up = new THREE.Vector3();
    this.right = new THREE.Vector3();
    this.ahead = new THREE.Vector3();
  }

  buildWalkers() {
    const g = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
    const { position, uv } = g.attributes;
    for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i), position.getZ(i));
    g.setAttribute('style', new THREE.Float32BufferAttribute(Array.from({ length: position.count }, () => [0.12, 0.62]).flat(), 2));
    const mesh = new THREE.InstancedMesh(g, patchMaterial(SHADE), WALKERS);
    mesh.frustumCulled = false;
    mesh.renderOrder = 1;
    return mesh;
  }

  /** Lay one moving patch flat on the ground beneath a body. */
  lay(slot, body, yaw, halfW, halfD, ground) {
    const { up, right, ahead, matrix } = this;
    this.field.normalInto(up, body.x, body.z, 1.5);
    if (ground > this.field.sample(body.x, body.z) + 0.2) up.set(0, 1, 0);
    ahead.set(Math.sin(yaw), 0, Math.cos(yaw));
    right.crossVectors(up, ahead).normalize();
    ahead.crossVectors(right, up);
    matrix.makeBasis(right.multiplyScalar(halfW), up, ahead.multiplyScalar(halfD));
    matrix.setPosition(body.x, ground + 0.13, body.z);
    this.walkers.setMatrixAt(slot, matrix);
  }

  update(game) {
    this.pools.visible = worldUniforms.uNight.value > 0.03;
    const { collision, player, van, islanders, mode } = game;
    let slot = 0;
    const onLand = (p) => this.field.sample(p.x, p.z) > -0.2 || collision.groundAt(p.x, p.z, p.y) > 0.3;
    if (onLand(van.position)) this.lay(slot++, van.position, van.yaw, 1.55, 2.75, collision.groundAt(van.position.x, van.position.z, van.position.y + 1));
    if (mode === 'foot' && onLand(player.position)) {
      const ground = collision.groundAt(player.position.x, player.position.z, player.position.y);
      const size = 0.62 / (1 + Math.max(0, player.position.y - ground) * 0.4);
      this.lay(slot++, player.position, 0, size, size, ground);
    }
    for (const p of islanders.people) {
      if (slot === WALKERS) break;
      if (p.model.root.visible) this.lay(slot++, p.model.root.position, 0, 0.58, 0.58, p.model.root.position.y);
    }
    this.walkers.count = slot;
    this.walkers.instanceMatrix.needsUpdate = true;
  }
}
