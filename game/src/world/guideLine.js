// The way ahead, drawn in the world: a moving blue line on the ground or the water, and a tall light at its end.
import * as THREE from '../../vendor/three.module.min.js';
import { clamp } from '../core/mathTools.js';
import { worldUniforms } from '../core/materials.js';

const LINKS = 48;
const STRIDE = 3;
const BLUE = '#0f7dff';

function lineMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8,
    uniforms: { uTime: worldUniforms.uTime, uLength: { value: 1 }, uColor: { value: new THREE.Color() } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uTime; uniform float uLength; uniform vec3 uColor; varying vec2 vAt;
      void main() {
        float side = abs(vAt.x);
        float chevron = fract((vAt.y + side * 1.1) / 6.0 - uTime * 0.55);
        float bright = smoothstep(0.0, 0.06, chevron) * smoothstep(0.42, 0.34, chevron);
        vec3 color = mix(uColor, mix(uColor, vec3(1.0), 0.8), bright);
        float edge = smoothstep(1.0, 0.86, side);
        float ends = smoothstep(1.0, 5.0, vAt.y) * smoothstep(0.0, 9.0, uLength - vAt.y);
        gl_FragColor = vec4(color, edge * ends * mix(0.88, 0.98, bright));
        #include <colorspace_fragment>
      }`,
  });
}

function lightMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: 'varying float vUp; void main() { vUp = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying float vUp; void main() { gl_FragColor = vec4(vec3(0.10, 0.50, 1.0) * pow(1.0 - vUp, 1.7) * 0.62, 1.0); }',
  });
}

export class GuideLine {
  constructor(game) {
    this.game = game;
    const g = new THREE.BufferGeometry();
    this.position = new Float32Array(LINKS * 6);
    this.uv = new Float32Array(LINKS * 4);
    const index = [];
    for (let i = 0; i < LINKS - 1; i++) index.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 2, i * 2 + 1, i * 2 + 3);
    g.setAttribute('position', new THREE.BufferAttribute(this.position, 3));
    g.setAttribute('uv', new THREE.BufferAttribute(this.uv, 2));
    g.setIndex(index);
    this.line = new THREE.Mesh(g, lineMaterial());
    this.line.frustumCulled = false;
    this.line.renderOrder = 3;
    this.light = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 60, 16, 1, true).translate(0, 30, 0), lightMaterial());
    this.light.renderOrder = 3;
    game.scene.add(this.line, this.light);
    this.hide();
  }

  hide() {
    this.line.visible = this.light.visible = false;
  }

  /** Points every few metres along the route, starting beside the traveller. */
  walkRoute(route, p) {
    let from = 1;
    let best = Infinity;
    for (let i = 1; i < Math.min(route.length, 60); i++) {
      const [a, b] = [route[i - 1], route[i]];
      const [dx, dz] = [b.x - a.x, b.z - a.z];
      const t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1));
      const d = Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z);
      if (d < best - 0.01) {
        best = d;
        from = i;
      }
    }
    const points = [{ x: p.x, z: p.z }];
    let spare = STRIDE;
    let last = points[0];
    for (let i = from; i < route.length && points.length < LINKS; i++) {
      let run = Math.hypot(route[i].x - last.x, route[i].z - last.z);
      while (run >= spare && points.length < LINKS) {
        const t = spare / run;
        last = { x: last.x + (route[i].x - last.x) * t, z: last.z + (route[i].z - last.z) * t };
        points.push(last);
        run -= spare;
        spare = STRIDE;
      }
      spare -= run;
      last = route[i];
    }
    return points;
  }

  /** color: of the road chosen for this parcel, or null for the usual blue. */
  update(goal, route, color = null) {
    if (!goal) return this.hide();
    const { game } = this;
    const p = game.body.position;
    const { collision, field, roads, world } = game;
    const away = Math.hypot(goal.x - p.x, goal.z - p.z);
    this.light.visible = goal.kind !== 'thief' && away > (goal.kind === 'van' || goal.kind === 'boat' ? 30 : 7);
    this.light.position.set(goal.x, Math.max(collision.groundAt(goal.x, goal.z), 0), goal.z);
    this.light.scale.setScalar(clamp(away / 160, 0.32, 3));
    const points = route.length > 1 ? this.walkRoute(route, p) : [];
    this.line.visible = points.length > 2;
    if (!this.line.visible) return;
    const half = game.mode === 'foot' ? 0.34 : game.mode === 'boat' ? 0.95 : 0.8;
    const surface = (x, z) => (goal.water ? world.water.heightAt(x, z) + 0.3 : Math.max(roads.deckHeight(x, z) ?? collision.groundAt(x, z), -0.1) + 0.17);
    points.forEach((q, i) => {
      const a = points[Math.max(0, i - 1)];
      const b = points[Math.min(points.length - 1, i + 1)];
      const run = Math.hypot(b.x - a.x, b.z - a.z) || 1;
      const [sx, sz] = [(-(b.z - a.z) / run) * half, ((b.x - a.x) / run) * half];
      [-1, 1].forEach((s, k) => {
        const [x, z] = [q.x + sx * s, q.z + sz * s];
        this.position.set([x, surface(x, z), z], i * 6 + k * 3);
        this.uv.set([s, i * STRIDE], i * 4 + k * 2);
      });
    });
    const { geometry, material } = this.line;
    geometry.setDrawRange(0, (points.length - 1) * 6);
    geometry.attributes.position.needsUpdate = geometry.attributes.uv.needsUpdate = true;
    material.uniforms.uColor.value.set(color ?? BLUE);
    material.uniforms.uLength.value = (points.length - 1) * STRIDE;
  }
}
