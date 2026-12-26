// The Dead Letter Spout: ninety metres of whirling sea with forty years of lost post going round in it. Also the light columns over both gates.
import * as THREE from '../../vendor/three.module.min.js';
import { lerp } from '../core/mathTools.js';
import { worldUniforms } from '../core/materials.js';

export const SPOUT_HEIGHT = 92;
const PAPERS = 220;

/** Its waist is a third of the way up; the foot spreads on the sea and the top opens into cloud. */
export const spoutRadius = (h) => 6.5 + 13 * h ** 1.7 + 9 * Math.exp(-h * 16);

function funnelMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: worldUniforms,
    vertexShader: `uniform float uTime; varying vec2 vAt; varying float vRim;
      void main() {
        vAt = uv; vec3 p = position;
        float sway = uv.y * uv.y * 5.0;
        p.x += sin(uTime * 0.6 + uv.y * 3.0) * sway; p.z += cos(uTime * 0.5 + uv.y * 2.6) * sway;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vRim = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform sampler2D uNoise; uniform float uTime; uniform float uNight; varying vec2 vAt; varying float vRim;
      void main() {
        float turn = vAt.x + vAt.y * 1.6 - uTime * 0.34;
        float a = texture2D(uNoise, vec2(turn, vAt.y * 0.55 - uTime * 0.10)).r;
        float b = texture2D(uNoise, vec2(turn * 3.0, vAt.y * 1.3 - uTime * 0.22)).g;
        float band = smoothstep(0.42, 0.66, a * 0.65 + b * 0.35);
        vec3 c = mix(vec3(0.02, 0.17, 0.30), vec3(0.12, 0.52, 0.62), band);
        c = mix(c, vec3(0.93, 0.95, 0.90), smoothstep(0.60, 0.74, b * 0.55 + a * 0.45));
        c = mix(c, vec3(0.9, 0.93, 0.92), smoothstep(0.07, 0.0, vAt.y));
        c *= 1.0 - uNight * 0.55;
        float edge = 1.0 - vRim;
        float alpha = (0.40 + 0.42 * band + 0.25 * edge) * smoothstep(1.0, 0.86, vAt.y);
        gl_FragColor = vec4(c, clamp(alpha, 0.0, 0.94));
        #include <colorspace_fragment>
      }`,
  });
}

/** A tall soft light that marks a gate from across the isles; it thins out as you come near. */
export function createGateLight(color, height = 420) {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uColor: { value: new THREE.Color(color) }, uPower: { value: 1 }, uTime: worldUniforms.uTime },
    vertexShader: 'varying vec2 vAt; varying float vRim; void main() { vAt = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vRim = abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uColor; uniform float uPower; uniform float uTime; varying vec2 vAt; varying float vRim; void main() { float glow = pow(vRim, 1.6) * pow(1.0 - vAt.y, 0.8); glow *= 0.85 + 0.15 * sin(vAt.y * 40.0 - uTime * 3.0); gl_FragColor = vec4(uColor * glow * uPower, 1.0); }',
  });
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, height, 24, 1, true).translate(0, height / 2, 0), material);
  mesh.renderOrder = 4;
  mesh.frustumCulled = false;
  return mesh;
}

export class Waterspout {
  constructor(scene, { x, z }) {
    this.group = new THREE.Group();
    this.group.position.set(x, -1, z);
    const profile = Array.from({ length: 28 }, (_, i) => new THREE.Vector2(spoutRadius(i / 27), (i / 27) * SPOUT_HEIGHT));
    const outer = new THREE.Mesh(new THREE.LatheGeometry(profile, 36), funnelMaterial());
    outer.renderOrder = 3.2;
    const spray = new THREE.Mesh(new THREE.RingGeometry(10, 34, 48, 1).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: worldUniforms,
      vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D uNoise; uniform float uTime; varying vec2 vP; void main() { float r = length(vP); float a = atan(vP.y, vP.x) / 6.2832; float n = texture2D(uNoise, vec2(a * 3.0 + r * 0.02 - uTime * 0.12, r * 0.03 + uTime * 0.05)).r; gl_FragColor = vec4(0.88, 0.95, 0.96, smoothstep(0.42, 0.62, n) * smoothstep(34.0, 14.0, r) * 0.8); }',
    }));
    spray.position.y = 1.7;
    spray.renderOrder = 3.1;
    this.papers = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.6, 0.4), new THREE.MeshBasicMaterial({ color: '#fff6e4', side: THREE.DoubleSide }), PAPERS);
    this.papers.frustumCulled = false;
    this.group.add(outer, spray, this.papers);
    this.pose = new THREE.Object3D();
    scene.add(this.group);
  }

  update(time, eye) {
    const far = Math.hypot(eye.x - this.group.position.x, eye.z - this.group.position.z);
    this.group.visible = far < 2200;
    this.papers.visible = far < 1100;
    if (!this.papers.visible) return;
    // Pale as the water, so nobody takes them for the letters that count.
    this.papers.material.color.set('#9fd3dc').multiplyScalar(lerp(1, 0.5, worldUniforms.uNight.value));
    for (let i = 0; i < PAPERS; i++) {
      const h = (i * 0.618 + time * (0.018 + (i % 5) * 0.004)) % 1;
      const a = i * 2.4 + time * (1.5 - h * 0.7);
      const r = spoutRadius(h) + 1 + (i % 7) * 0.9;
      this.pose.position.set(Math.sin(a) * r, h * SPOUT_HEIGHT, Math.cos(a) * r);
      this.pose.rotation.set(time * 2 + i, a, i);
      this.pose.scale.setScalar(Math.min(1, h * 12, (1 - h) * 12));
      this.pose.updateMatrix();
      this.papers.setMatrixAt(i, this.pose.matrix);
    }
    this.papers.instanceMatrix.needsUpdate = true;
  }
}
