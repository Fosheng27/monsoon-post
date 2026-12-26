// The monsoon's own wave: a curling wall of water that bends along the road, with two arms racing ahead on either side.
import * as THREE from '../../vendor/three.module.min.js';
import { clamp, lerp } from '../core/mathTools.js';
import { worldUniforms } from '../core/materials.js';

const ACROSS = 56;
/** The cut through the wave, from the foam at its foot up the face, over the lip and down its back: [toward you, height share]. */
const CUT = [[1.5, -0.12], [0.2, 0.06], [-1.4, 0.3], [-1.6, 0.58], [-0.4, 0.82], [2.4, 0.99], [5.2, 0.93], [6.4, 0.78], [4.2, 1.0], [-2, 1.02], [-9, 0.62], [-22, -0.15]];
const FOAM = 110;

const vertexShader = `
  attribute vec2 at; varying vec2 vAt; varying float vDeep; varying vec3 vWorld;
  void main() { vAt = at; vWorld = position; vec4 mv = viewMatrix * vec4(position, 1.0); vDeep = -mv.z; gl_Position = projectionMatrix * mv; }`;
const fragmentShader = `
  uniform float uTime; uniform float uDark; uniform float uFlood; uniform vec3 uHorizon; varying vec2 vAt; varying float vDeep; varying vec3 vWorld;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float soft(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
  void main() {
    float up = vAt.y;
    vec3 c = mix(vec3(0.004, 0.06, 0.13), vec3(0.012, 0.22, 0.31), smoothstep(0.0, 0.42, up));
    c = mix(c, vec3(0.1, 0.62, 0.6), smoothstep(0.3, 0.52, up));
    // Water drawn up the face in long streaks, and foam torn off the lip.
    float streak = soft(vec2(vAt.x * 90.0, up * 5.0 - uTime * 2.6));
    float fine = soft(vec2(vAt.x * 210.0, up * 12.0 - uTime * 4.0));
    c += vec3(0.16, 0.3, 0.3) * smoothstep(0.58, 0.95, streak) * smoothstep(0.75, 0.2, up);
    c = mix(c, c * vec3(1.9, 1.15, 0.62) + vec3(0.09, 0.055, 0.01), uFlood * 0.75);
    float foam = smoothstep(0.47, 0.6, up + fine * 0.16 - 0.08) * smoothstep(0.86, 0.66, up + fine * 0.1);
    foam = max(foam, smoothstep(0.09, 0.0, up - fine * 0.07));
    foam = max(foam, smoothstep(0.62, 0.85, streak * fine * 1.9) * 0.55);
    // The back of the wave is plain dark water.
    c = mix(c, vec3(0.02, 0.2, 0.3), smoothstep(0.76, 0.86, up));
    c = mix(c, vec3(0.8, 0.93, 0.95), foam);
    c *= mix(0.9, 0.55, uDark);
    c = mix(c, uHorizon, clamp(1.0 - exp(-vDeep * 0.0022), 0.0, 0.6));
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`;

export class GiantWave {
  constructor(scene) {
    const rows = CUT.length;
    const g = new THREE.BufferGeometry();
    this.positions = new THREE.BufferAttribute(new Float32Array((ACROSS + 1) * rows * 3), 3);
    const at = [];
    const index = [];
    for (let i = 0; i <= ACROSS; i++) {
      for (let k = 0; k < rows; k++) {
        at.push(i / ACROSS, k / (rows - 1));
        if (i === ACROSS || k === rows - 1) continue;
        const a = i * rows + k;
        index.push(a, a + rows, a + 1, a + 1, a + rows, a + rows + 1);
      }
    }
    g.setAttribute('position', this.positions);
    g.setAttribute('at', new THREE.Float32BufferAttribute(at, 2));
    g.setIndex(index);
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader, fragmentShader, uniforms: { uTime: worldUniforms.uTime, uHorizon: worldUniforms.uHorizon, uDark: { value: 0 }, uFlood: { value: 0 } } }));
    this.mesh.frustumCulled = false;
    this.foam = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshLambertMaterial({ color: '#dff3f6', emissive: '#3f7480', emissiveIntensity: 0.35 }), FOAM);
    this.foam.frustumCulled = false;
    for (const m of [this.mesh, this.foam]) {
      m.layers.enable(1);
      m.visible = false;
      scene.add(m);
    }
    this.pose = new THREE.Object3D();
    this.point = {};
  }

  /** The monsoon's wave is deep sea green; a flood brings the hills along. */
  color(flood) {
    this.mesh.material.uniforms.uFlood.value = flood ? 1 : 0;
  }

  hide() {
    this.mesh.visible = this.foam.visible = false;
  }

  /** One point across the wave: where it stands on the road map, which way it faces, and how tall it is there. */
  shape(u, arms, height) {
    const side = Math.sign(u - 0.5) || 1;
    const t = Math.abs(u - 0.5) * 2;
    if (t < 0.38) {
      const c = t / 0.38;
      return { s: c * c * 5, lane: side * c * 17, ahead: 1 - c * 0.4, inward: side * c * 0.4, tall: height };
    }
    const c = (t - 0.38) / 0.62;
    return { s: 5 + c * arms, lane: side * (17 + c * 6), ahead: 0.35 * (1 - c), inward: side, tall: lerp(height * 0.96, height * 0.2, Math.sin(c * Math.PI * 0.5) ** 0.8) };
  }

  /**
   * route(s, lane) gives a spot on the ground; s is where the wave stands, arms how far its sides reach ahead,
   * height in metres at the middle.
   */
  update(route, s, arms, height, time) {
    this.mesh.visible = this.foam.visible = height > 0.3;
    if (!this.mesh.visible) return;
    this.mesh.material.uniforms.uDark.value = clamp(worldUniforms.uNight.value);
    const rows = CUT.length;
    for (let i = 0; i <= ACROSS; i++) {
      const u = i / ACROSS;
      const q = this.shape(u, arms, height);
      const swell = 1 + Math.sin(u * 34 + time * 3.1) * 0.05 + Math.sin(u * 13 - time * 4.3) * 0.06;
      const scale = Math.sqrt(q.tall / 14);
      for (let k = 0; k < rows; k++) {
        const [out, up] = CUT[k];
        const reach = out * scale * (1 + Math.sin(u * 51 + time * 5 + k) * 0.08);
        const p = route(s + q.s + reach * q.ahead, q.lane - reach * q.inward);
        this.positions.setXYZ(i * rows + k, p.x, p.y + up * q.tall * swell, p.z);
      }
    }
    this.positions.needsUpdate = true;
    for (let i = 0; i < FOAM; i++) {
      const u = (i * 0.61803) % 1;
      const q = this.shape(u, arms, height);
      const life = (time * (0.8 + (i % 7) * 0.13) + i * 0.37) % 1;
      const lip = i % 3 === 0;
      const p = route(s + q.s + (lip ? 5 + life * 7 : 1.5 + life * 4.5) * Math.max(0.2, q.ahead) * Math.sqrt(q.tall / 14), q.lane - q.inward * (lip ? 4 + life * 5 : 1 + life * 3) * Math.sqrt(q.tall / 14));
      this.pose.position.set(p.x, p.y + (lip ? q.tall * (0.95 - life * life * 0.8) : Math.sin(life * Math.PI) * 1.8), p.z);
      this.pose.scale.setScalar((lip ? 0.75 : 1.5) * Math.sin(life * Math.PI) * clamp(q.tall / 13, 0.3, 1.35));
      this.pose.updateMatrix();
      this.foam.setMatrixAt(i, this.pose.matrix);
    }
    this.foam.instanceMatrix.needsUpdate = true;
  }
}
