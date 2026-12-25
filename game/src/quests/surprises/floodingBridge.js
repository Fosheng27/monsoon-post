// The Heron Bridge at a spring tide: the bay comes up to meet it, and it is a race to the other side.
import * as THREE from '../../../vendor/three.module.min.js';
import { clamp } from '../../core/mathTools.js';
import { worldUniforms } from '../../core/materials.js';

const SECONDS = 23;
const HALF = 26;

export class FloodingBridge {
  constructor(game) {
    this.game = game;
    this.on = false;
    // Only the part that stands in the water.
    const all = game.roads.roads.find((r) => r.id === 'Heron Bridge').points;
    this.points = all.slice(all.findIndex((p) => p.bridge), all.findLastIndex((p) => p.bridge) + 1);
    this.seconds = Math.max(9, Math.round((SECONDS * this.points.length) / all.length));
    this.seen = new Set();
    const { points } = this;
    const across = 9;
    const position = new Float32Array(points.length * across * 3);
    const at = [];
    const index = [];
    points.forEach((p, i) => {
      for (let k = 0; k < across; k++) {
        const lane = (k / (across - 1) - 0.5) * HALF * 2;
        const n = i * across + k;
        position.set([p.x - p.dz * lane, 0, p.z + p.dx * lane], n * 3);
        at.push(i / points.length, k / (across - 1));
        if (i && k) index.push(n, n - 1, n - across, n - 1, n - across - 1, n - across);
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(position, 3));
    g.setAttribute('at', new THREE.Float32BufferAttribute(at, 2));
    g.setIndex(index);
    this.water = new THREE.Mesh(g, new THREE.ShaderMaterial({
      side: THREE.DoubleSide, transparent: true, uniforms: { uTime: worldUniforms.uTime, uHorizon: worldUniforms.uHorizon, uLevel: { value: 0 } },
      vertexShader: `attribute vec2 at; uniform float uTime; uniform float uLevel; varying vec2 vAt; varying float vUp;
        void main() { vAt = at; vec3 p = position; float w = sin(p.x * 0.21 + uTime * 2.1) * sin(p.z * 0.17 - uTime * 1.6); vUp = w;
          float shore = smoothstep(0.0, 0.07, at.x) * smoothstep(1.0, 0.93, at.x); p.y = mix(-1.5, uLevel, shore) + w * 0.55 - pow(abs(at.y - 0.5) * 2.0, 3.0) * 5.0; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `uniform float uTime; uniform vec3 uHorizon; varying vec2 vAt; varying float vUp;
        float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float soft(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
        void main() { float n = soft(vec2(vAt.x * 120.0 + uTime * 0.6, vAt.y * 14.0 - uTime)) * soft(vec2(vAt.x * 260.0 - uTime, vAt.y * 30.0));
          vec3 c = mix(vec3(0.02, 0.2, 0.3), vec3(0.06, 0.5, 0.52), vUp * 0.5 + 0.5); c = mix(c, vec3(0.85, 0.97, 0.98), smoothstep(0.34, 0.6, n + vUp * 0.12)); c = mix(c, uHorizon, 0.12);
          gl_FragColor = vec4(c, 0.93 * smoothstep(0.0, 0.03, vAt.x) * smoothstep(1.0, 0.97, vAt.x)); #include <colorspace_fragment>
        }`.replace('; #include', ';\n#include'),
    }));
    this.water.frustumCulled = false;
    this.water.visible = false;
    game.scene.add(this.water);
  }

  reset() {
    if (this.on) this.game.ui.hud.chip(null);
    this.on = false;
    this.ebb = 0;
    this.water.visible = false;
    this.seen = new Set();
  }

  get step() {
    return this.on ? { id: 'bridge', text: 'The bridge is flooding! Hold [Shift] and get across' } : null;
  }

  /** Where along the bridge a point is, 0..1, or null when it is not on it. */
  along({ x, z }) {
    const near = this.game.roads.nearest(x, z);
    if (near?.road.id !== 'Heron Bridge' || near.distance > 6) return null;
    const i = this.points.indexOf(near.p);
    return i < 0 ? null : i / (this.points.length - 1);
  }

  begin(way) {
    this.on = true;
    this.way = way;
    this.time = 0;
    this.water.visible = true;
    this.game.audio.waveRises();
    this.game.ui.hud.banner('Spring tide!', 'The bay is coming up through the bridge. Get across!');
  }

  update(dt, road) {
    const { game } = this;
    const { van } = game;
    const top = Math.max(...this.points.map((p) => p.y));
    if (!this.on) {
      if (this.ebb > 0) {
        this.ebb -= dt * 0.8;
        this.water.material.uniforms.uLevel.value = this.high * clamp(this.ebb) - 0.5;
        this.water.visible = this.ebb > 0 && game.camera.position.y > this.water.material.uniforms.uLevel.value + 0.8;
      }
      if (!road.clear || game.navigation.task?.kind !== 'deliver' || van.speed < 10) return;
      const id = game.navigation.task.id;
      const at = this.along(van.position);
      if (this.seen.has(id) || at === null) return;
      const i = Math.round(at * (this.points.length - 1));
      const way = van.velocity.x * this.points[i].dx + van.velocity.z * this.points[i].dz > 0 ? 1 : -1;
      if ((way > 0 ? at : 1 - at) > 0.12) return;
      this.seen.add(id);
      this.begin(way);
      return;
    }
    this.time += dt;
    const t = this.time / this.seconds;
    const level = this.high = (top + 1.1) * clamp(t) ** 0.8;
    this.water.material.uniforms.uLevel.value = level - 0.5;
    const at = this.along(van.position);
    const share = at === null ? null : this.way > 0 ? at : 1 - at;
    const left = Math.max(0, this.seconds - this.time);
    game.ui.hud.chip(`Bridge floods in ${Math.ceil(left)}`, share === null ? '' : `${Math.round((1 - share) * (this.points.length - 1) * 4)} m to go`);
    if (level > van.position.y + 0.2 && share !== null) {
      // Not a drowning, just a very wet and slow walk of shame.
      van.velocity.multiplyScalar(1 - Math.min(0.5, dt * 0.55));
      this.wet = true;
    }
    if (share !== null && share < 0.965 && this.time < this.seconds + 14 && game.mode === 'van') return;
    this.on = false;
    this.ebb = 1;
    game.ui.hud.chip(null);
    if (share === null || share < 0.9) return;
    if (this.wet) game.ui.hud.toast('Across, and thoroughly rinsed', 'good');
    else {
      game.journey.coins += 15;
      game.rewards.add(60, 'beat the tide');
      game.stunts.trick('Beat the tide', 300, 0.4);
      game.audio.fanfare(1);
      game.ui.hud.banner('Dry wheels!', `Across with ${left.toFixed(1)} seconds to spare  (+15 coins)`);
    }
    this.wet = false;
  }
}
