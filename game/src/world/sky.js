// Sky dome: gradient, sun, moon, stars, drifting cloud, and the monsoon wall that grows in the west.
import * as THREE from '../../vendor/three.module.min.js';
import { worldUniforms } from '../core/materials.js';

const VERTEX = `
  varying vec3 vDir;
  void main() {
    vDir = position;
    vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0);
    gl_Position = p.xyww;
  }`;

const FRAGMENT = `
  uniform float uTime; uniform float uNight; uniform float uCloud; uniform float uWall; uniform float uFlash;
  uniform vec3 uSkyTop; uniform vec3 uHorizon; uniform vec3 uSunColor; uniform vec3 uSunDir; uniform vec3 uMoonDir; uniform vec3 uCloudLight; uniform vec3 uCloudShade;
  uniform sampler2D uNoise;
  varying vec3 vDir;
  float starField(vec3 d) {
    vec2 p = vec2(atan(d.z, d.x) * 60.0, asin(d.y) * 75.0);
    vec2 cell = floor(p);
    float r = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5);
    vec2 at = fract(p) - vec2(fract(r * 91.0), fract(r * 57.0)) * 0.7 - 0.15;
    return step(0.86, r) * smoothstep(0.12, 0.0, length(at)) * (0.6 + 0.4 * sin(uTime * 2.0 + r * 90.0));
  }
  void main() {
    vec3 d = normalize(vDir);
    float up = max(d.y, 0.0);
    vec3 color = mix(uHorizon, uSkyTop, pow(smoothstep(0.0, 0.75, up), 0.62));
    float sun = max(dot(d, uSunDir), 0.0);
    color += uSunColor * (smoothstep(0.99925, 0.9996, sun) * 1.6 + pow(sun, 700.0) * 0.5 + pow(sun, 60.0) * 0.22 + pow(sun, 7.0) * 0.13) * (1.0 - uWall * 0.4);
    color += vec3(0.85, 0.92, 1.0) * smoothstep(0.99955, 0.9997, dot(d, uMoonDir)) * uNight * 1.2;
    color += vec3(0.4, 0.5, 0.7) * pow(max(dot(d, uMoonDir), 0.0), 90.0) * uNight * 0.35;
    color += vec3(0.9, 0.95, 1.0) * starField(d) * uNight * smoothstep(0.03, 0.3, d.y);
    if (d.y > 0.0) {
      vec2 p = d.xz / (d.y + 0.13);
      vec3 a = texture2D(uNoise, p * 0.035 + vec2(uTime * 0.0009, uTime * 0.0004)).rgb;
      vec3 b = texture2D(uNoise, p * 0.11 + vec2(uTime * 0.0016, 0.0)).rgb;
      float puff = a.r * 0.68 + b.g * 0.32;
      float cover = smoothstep(0.68 - uCloud * 0.40, 0.84 - uCloud * 0.30, puff + 0.06);
      float body = texture2D(uNoise, p * 0.035 + uSunDir.xz * 0.02 + vec2(uTime * 0.0009, uTime * 0.0004)).r;
      vec3 cloud = mix(uCloudLight, uCloudShade, clamp((body - 0.36) * 1.9 + uCloud * 0.25, 0.0, 1.0));
      cloud += uSunColor * pow(sun, 8.0) * 0.3;
      color = mix(color, cloud, cover * smoothstep(0.015, 0.2, d.y) * 0.92);
    }
    float west = smoothstep(-0.35, 0.95, dot(normalize(d.xz + 1e-5), vec2(-0.93, -0.36)));
    vec3 billow = texture2D(uNoise, vec2(atan(d.z, d.x) * 0.477465 + uTime * 0.0012, d.y * 0.8 - uTime * 0.0006)).rgb;
    float top = uWall * (0.10 + 0.34 * west * west) * step(0.02, west) * (0.75 + billow.r * 0.8);
    float wall = smoothstep(top, top - 0.06 - top * 0.45, d.y) * smoothstep(0.02, 0.3, uWall * west);
    vec3 wallColor = mix(vec3(0.10, 0.12, 0.19), vec3(0.32, 0.34, 0.45), billow.g * 0.9) * (0.25 + 0.95 * (1.0 - uNight));
    wallColor = mix(wallColor, uHorizon, smoothstep(0.09, -0.01, d.y) * 0.55);
    wallColor += vec3(0.75, 0.8, 1.0) * uFlash * smoothstep(0.35, 0.75, billow.b) * 0.9;
    color = mix(color, wallColor, wall * 0.94);
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }`;

export class Sky {
  constructor() {
    this.uniforms = {
      ...worldUniforms,
      uCloud: { value: 0.3 },
      uWall: { value: 0.1 },
      uFlash: { value: 0 },
      uMoonDir: { value: new THREE.Vector3(0, 1, 0) },
      uCloudLight: { value: new THREE.Color('#fff8ee') },
      uCloudShade: { value: new THREE.Color('#b9c6d8') },
    };
    const material = new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: this.uniforms, side: THREE.BackSide, depthWrite: false });
    this.mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 1;
  }
}
