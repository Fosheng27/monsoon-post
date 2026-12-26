// The sea: rolling waves that calm in the shallows, clear turquoise over sand, foam on every shore.
import * as THREE from '../../vendor/three.module.min.js';
import { clamp } from '../core/mathTools.js';
import { worldUniforms } from '../core/materials.js';
import { GROUND_UV } from './groundPaint.js';

// direction x, direction z, wavelength factor, speed, share of height
const SWELLS = [[0.8, 0.6, 0.085, 1.05, 0.5], [-0.5, 0.86, 0.14, 1.4, 0.3], [0.96, -0.28, 0.23, 1.9, 0.2]];

const VERTEX = `
  uniform float uTime; uniform float uSwell; uniform sampler2D uHeights;
  varying vec3 vWorld; varying vec3 vWaveNormal;
  ${GROUND_UV}
  #include <common>
  #include <fog_pars_vertex>
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    float depth = -texture2D(uHeights, groundUv(world.xz)).r;
    float lift = uSwell * smoothstep(0.2, 7.0, depth) * smoothstep(900.0, 250.0, distance(world.xz, cameraPosition.xz));
    vec2 tilt = vec2(0.0);
    ${SWELLS.map(([dx, dz, k, w, a]) => `{
      float phase = dot(world.xz, vec2(${dx}, ${dz})) * ${k} + uTime * ${w.toFixed(2)};
      world.y += sin(phase) * ${a} * lift;
      tilt += vec2(${dx}, ${dz}) * cos(phase) * ${k} * ${a} * lift;
    }`).join('\n')}
    vWaveNormal = vec3(-tilt.x, 1.0, -tilt.y);
    vWorld = world.xyz;
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;

const FRAGMENT = `
  uniform float uTime; uniform float uSwell; uniform float uNight; uniform float uStorm;
  uniform sampler2D uHeights; uniform sampler2D uNoise;
  uniform vec3 uSkyTop; uniform vec3 uHorizon; uniform vec3 uSunColor; uniform vec3 uSunDir; uniform vec3 uLight;
  varying vec3 vWorld; varying vec3 vWaveNormal;
  ${GROUND_UV}
  #include <common>
  #include <fog_pars_fragment>
  void main() {
    vec2 p = vWorld.xz;
    float depth = max(vWorld.y - texture2D(uHeights, groundUv(p)).r, 0.0);
    vec3 toEye = cameraPosition - vWorld;
    float range = length(toEye);
    toEye /= range;
    vec3 a = texture2D(uNoise, p * 0.021 + vec2(uTime * 0.012, uTime * 0.007)).rgb;
    vec3 b = texture2D(uNoise, p * 0.067 + vec2(-uTime * 0.021, uTime * 0.016)).rgb;
    vec3 c = texture2D(uNoise, p * 0.19 + vec2(uTime * 0.03, -uTime * 0.024)).rgb;
    // Ripples only: a calm sea is one colour, and leaves the pattern to the wind.
    vec2 chop = (a.rg * 0.5 + b.gb * 0.6 + c.rg * 0.7 - 0.9) * mix(0.26, 0.025, smoothstep(12.0, 260.0, range)) * (0.45 + uSwell * 0.55);
    vec3 n = normalize(vWaveNormal + vec3(chop.x, 0.0, chop.y));
    float fresnel = 0.04 + 0.96 * pow(1.0 - max(dot(n, toEye), 0.0), 4.0);
    vec3 shallow = vec3(0.16, 0.66, 0.62);
    vec3 middle = vec3(0.03, 0.43, 0.54);
    vec3 deep = vec3(0.012, 0.19, 0.37);
    vec3 body = mix(shallow, middle, smoothstep(0.3, 3.2, depth));
    body = mix(body, deep, smoothstep(3.0, 24.0, depth));
    body = mix(body, vec3(0.09, 0.17, 0.18), uStorm * 0.5) * uLight;
    vec3 bounce = reflect(-toEye, n);
    vec3 sky = mix(uHorizon, uSkyTop, pow(clamp(bounce.y, 0.0, 1.0), 0.55));
    vec3 color = mix(body, sky, fresnel * 0.75);
    float glint = pow(max(dot(bounce, uSunDir), 0.0), 260.0) * 2.6 + pow(max(dot(bounce, uSunDir), 0.0), 26.0) * 0.16;
    color += uSunColor * glint;
    float lace = texture2D(uNoise, p * 0.11 + vec2(uTime * 0.02, 0.0)).g;
    float wash = sin(depth * 5.0 - uTime * 1.5 + a.r * 5.0) * 0.5 + 0.5;
    float foam = smoothstep(0.75, 0.08, depth) * smoothstep(0.5, 0.7, lace + wash * 0.2);
    foam = max(foam, smoothstep(0.11, 0.02, depth));
    foam = max(foam, smoothstep(0.70, 0.84, a.g + b.r * 0.35 - 0.1) * smoothstep(0.95, 1.7, uSwell) * 0.6);
    color = mix(color, vec3(0.94, 0.97, 0.95) * uLight, foam * 0.85);
    float alpha = clamp(mix(0.42, 1.0, smoothstep(0.1, 4.0, depth)) + fresnel * 0.5 + foam, 0.0, 1.0) * smoothstep(0.0, 0.05, depth);
    gl_FragColor = vec4(color, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }`;

/** Rings that widen with distance: fine waves near the camera, few triangles at the horizon. */
function ringGeometry() {
  const spokes = 112;
  const radii = [0];
  for (let r = 3; r < 5200; r *= 1.115) radii.push(r + radii.length * 1.4);
  const position = [0, 0, 0];
  const index = [];
  for (let k = 1; k < radii.length; k++) {
    for (let s = 0; s < spokes; s++) {
      const a = (s / spokes) * Math.PI * 2;
      position.push(Math.cos(a) * radii[k], 0, Math.sin(a) * radii[k]);
      const next = (s + 1) % spokes;
      const here = 1 + (k - 1) * spokes;
      if (k === 1) index.push(0, here + next, here + s);
      else index.push(here - spokes + s, here - spokes + next, here + s, here + s, here - spokes + next, here + next);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  return g;
}

export class Water {
  constructor(field, paint) {
    this.field = field;
    this.swell = 0.6;
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      fog: true,
      uniforms: {
        ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
        ...worldUniforms,
        uHeights: { value: paint.heightTexture },
        uSwell: { value: 0.6 },
        uLight: { value: new THREE.Color(1, 1, 1) },
      },
    });
    this.uniforms = material.uniforms;
    this.mesh = new THREE.Mesh(ringGeometry(), material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 2;
  }

  /** Water surface height at a point: the same sum the shader draws. */
  heightAt(x, z) {
    const depth = -this.field.sample(x, z);
    const t = clamp((depth - 0.2) / 6.8);
    const lift = this.swell * t * t * (3 - 2 * t);
    let y = 0;
    for (const [dx, dz, k, w, a] of SWELLS) y += Math.sin((x * dx + z * dz) * k + worldUniforms.uTime.value * w) * a * lift;
    return y;
  }

  update(eye, swell, light) {
    this.swell = swell;
    this.uniforms.uSwell.value = swell;
    this.uniforms.uLight.value.copy(light);
    this.mesh.position.set(eye.x, 0, eye.z);
  }
}
