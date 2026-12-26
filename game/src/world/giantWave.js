// The monsoon's own wave: a curling wall of water that bends along the road, with two arms racing ahead on either side.
import * as THREE from '../../vendor/three.module.min.js';
import { clamp, lerp } from '../core/mathTools.js';
import { worldUniforms } from '../core/materials.js';

const ACROSS = 56;
/** The cut through the wave, from the foam at its foot up the face, over the lip and down its back: [toward you, height share]. */
const CUT = [[1.5, -0.12], [0.2, 0.06], [-1.4, 0.3], [-1.6, 0.58], [-0.4, 0.82], [2.4, 0.99], [5.2, 0.93], [6.4, 0.78], [4.2, 1.0], [-2, 1.02], [-9, 0.62], [-22, -0.15]];
const FOAM = 230;

const vertexShader = `
  attribute vec2 at; varying vec2 vAt; varying float vDeep; varying vec3 vWorld;
  void main() { vAt = at; vWorld = position; vec4 mv = viewMatrix * vec4(position, 1.0); vDeep = -mv.z; gl_Position = projectionMatrix * mv; }`;
const fragmentShader = `
  uniform float uTime; uniform float uDark; uniform float uFlood; uniform vec3 uHorizon; varying vec2 vAt; varying float vDeep; varying vec3 vWorld;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float soft(vec2 p) { vec2 i = floor(p); vec2 f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }
  void main() {
    float up = vAt.y;
    // Metres along the wave and up it, near enough, so nothing is stretched into curtains.
    vec2 m = vec2(vAt.x * 15.0, up * 5.5);
    float slow = soft(m * 0.7 + vec2(uTime * 0.10, -uTime * 0.45));
    float mid = soft(m * 1.9 + vec2(-uTime * 0.16, -uTime * 0.95));
    float fine = soft(m * 5.3 + vec2(uTime * 0.2, -uTime * 1.7));
    // Deep and heavy at the foot, thin enough near the lip for the light to come through.
    vec3 c = mix(vec3(0.004, 0.075, 0.15), vec3(0.010, 0.21, 0.30), smoothstep(0.0, 0.34, up));
    c = mix(c, vec3(0.04, 0.52, 0.52), smoothstep(0.22, 0.50, up + (slow - 0.5) * 0.12));
    c = mix(c, vec3(0.30, 0.86, 0.72), smoothstep(0.40, 0.53, up) * 0.75);
    // Long swells rolling up the face, each with its own gleam.
    float roll = sin(up * 34.0 - uTime * 3.2 + slow * 7.0 + vAt.x * 5.0);
    c += vec3(0.05, 0.13, 0.13) * smoothstep(0.55, 1.0, roll) * smoothstep(0.56, 0.2, up);
    c = mix(c, c * vec3(2.1, 1.1, 0.55) + vec3(0.10, 0.06, 0.012), uFlood * 0.62);
    // Lace: thin torn threads of foam sliding down the face, thicker toward the lip.
    float lace = 1.0 - abs(mid * 2.0 - 1.0);
    float foam = smoothstep(0.90, 0.985, lace + (fine - 0.5) * 0.3) * (0.10 + 0.5 * smoothstep(0.1, 0.5, up));
    float torn = up + (slow - 0.5) * 0.09 + (mid - 0.5) * 0.05 + (fine - 0.5) * 0.03;
    foam = max(foam, smoothstep(0.485, 0.545, torn) * smoothstep(0.93, 0.74, torn));
    foam = max(foam, smoothstep(0.13, 0.03, up + (mid - 0.5) * 0.10 + (fine - 0.5) * 0.05));
    c = mix(c, vec3(0.02, 0.2, 0.3), smoothstep(0.84, 0.94, up) * (1.0 - uFlood * 0.5));
    vec3 white = mix(vec3(0.66, 0.84, 0.88), vec3(1.0, 1.0, 0.97), smoothstep(0.25, 0.7, fine * 0.5 + mid * 0.5));
    c = mix(c, white, foam);
    c *= mix(0.9, 0.55, uDark);
    c = mix(c, uHorizon, clamp(1.0 - exp(-vDeep * 0.0022), 0.0, 0.6));
    gl_FragColor = vec4(c, 1.0);
    #include <colorspace_fragment>
  }`;

/** Soft puffs of spray that always face the eye. */
function sprayMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uHorizon: worldUniforms.uHorizon, uDark: { value: 0 }, uNoise: worldUniforms.uNoise },
    vertexShader: `varying vec2 vP; varying float vSeed; varying float vThin;
      void main() {
        vP = position.xy; vSeed = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.11;
        float size = length(instanceMatrix[0].xyz);
        vec4 mv = viewMatrix * vec4(instanceMatrix[3].xyz, 1.0);
        vThin = smoothstep(2.0, 11.0, -mv.z);
        mv.xy += position.xy * size;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform sampler2D uNoise; uniform vec3 uHorizon; uniform float uDark; varying vec2 vP; varying float vSeed; varying float vThin;
      void main() {
        float d = length(vP); float n = texture2D(uNoise, vP * 0.16 + fract(vSeed)).g;
        float a = smoothstep(1.0, 0.25, d + (n - 0.5) * 0.9) * 0.74 * vThin;
        if (a < 0.01) discard;
        vec3 c = mix(vec3(0.70, 0.85, 0.89), vec3(1.0, 1.0, 0.98), smoothstep(-0.7, 0.6, vP.y + (n - 0.5)));
        gl_FragColor = vec4(c * mix(1.0, 0.6, uDark), a);
        #include <colorspace_fragment>
      }`,
  });
}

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
    this.foam = new THREE.InstancedMesh(new THREE.PlaneGeometry(2, 2), sprayMaterial(), FOAM);
    this.foam.renderOrder = 3.6;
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
    this.mesh.material.uniforms.uDark.value = this.foam.material.uniforms.uDark.value = clamp(worldUniforms.uNight.value);
    const rows = CUT.length;
    for (let i = 0; i <= ACROSS; i++) {
      const u = i / ACROSS;
      const q = this.shape(u, arms, height);
      const swell = 1 + Math.sin(u * 15 + time * 1.9) * 0.035 + Math.sin(u * 8 - time * 2.6) * 0.04;
      const scale = Math.sqrt(q.tall / 14);
      for (let k = 0; k < rows; k++) {
        const [out, up] = CUT[k];
        const reach = out * scale * (1 + Math.sin(u * 22 + time * 3.4 + k * 0.6) * 0.06);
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
      this.pose.position.set(p.x, p.y + (lip ? q.tall * (0.95 - life * life * 0.3) : Math.sin(life * Math.PI) * 1.8), p.z);
      this.pose.scale.setScalar((lip ? 2.3 : 2.9) * Math.sin(life * Math.PI) * clamp(q.tall / 13, 0.3, 1.5));
      this.pose.updateMatrix();
      this.foam.setMatrixAt(i, this.pose.matrix);
    }
    this.foam.instanceMatrix.needsUpdate = true;
  }
}
