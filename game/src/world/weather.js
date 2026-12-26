// Weather fronts, rain you can see, lightning, wind, and the monsoon that closes in as the days pass.
import * as THREE from '../../vendor/three.module.min.js';
import { clamp, ease, lerp } from '../core/mathTools.js';
import { worldUniforms } from '../core/materials.js';
import { noise } from '../core/random.js';

export const MONSOON_DAY = 8;

const KINDS = {
  clear: { name: 'Clear', cloud: 0.12, gloom: 0, rain: 0, wind: 0.35 },
  breezy: { name: 'Trade wind', cloud: 0.27, gloom: 0.03, rain: 0, wind: 0.7 },
  storm: { name: 'Monsoon', cloud: 1, gloom: 0.85, rain: 1, wind: 1.5 },
};

/** What it is like inside the storm front. */
const FRONT = { cloud: 1, gloom: 0.8, rain: 1, wind: 1.35 };

function rainMesh() {
  const drops = 2600;
  const position = [];
  for (let i = 0; i < drops; i++) {
    const p = [Math.random() * 44, Math.random() * 26, Math.random() * 44];
    position.push(...p, 0, ...p, 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(drops * 6).fill(0), 3));
  g.setAttribute('drop', new THREE.Float32BufferAttribute(position, 4));
  const material = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: worldUniforms.uTime, uHorizon: worldUniforms.uHorizon, uAmount: { value: 0 }, uLean: { value: 0.1 } },
    vertexShader: `
      attribute vec4 drop; uniform float uTime; uniform float uAmount; uniform float uLean; varying float vFade;
      void main() {
        vec3 box = vec3(44.0, 26.0, 44.0);
        vec3 p = drop.xyz;
        p.y -= uTime * 30.0;
        p.x += uTime * 30.0 * uLean;
        p = mod(p - cameraPosition, box) - box * 0.5;
        float streak = drop.w * (0.8 + uAmount * 1.7);
        p.y += streak;
        p.x -= streak * uLean;
        vFade = (drop.w > 0.5 ? 0.08 : 0.45 + uAmount * 0.4) * step(fract(drop.x * 7.31), uAmount);
        gl_Position = projectionMatrix * viewMatrix * vec4(p + cameraPosition, 1.0);
      }`,
    fragmentShader: 'uniform vec3 uHorizon; varying float vFade; void main() { gl_FragColor = vec4(uHorizon + 0.34, vFade); }',
  });
  const mesh = new THREE.LineSegments(g, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  return mesh;
}

export class Weather {
  constructor(scene) {
    this.kind = 'clear';
    this.now = { ...KINDS.clear };
    this.rain = rainMesh();
    this.wet = 0;
    this.flash = 0;
    this.nextStrike = 8;
    this.forced = null;
    scene.add(this.rain);
  }

  get name() {
    return this.soak > 0.5 ? 'Storm front' : KINDS[this.kind].name;
  }

  /** Outside the storm front the isles keep their sun; only the wind follows a forecast. */
  forecast(day, hour, closeness) {
    const roll = noise((day * 24 + hour) / 5.3, 4.2, 777) * 0.6 + 0.42 + closeness * 0.2;
    if (day === 1 && hour < 20) return hour < 13 ? 'clear' : 'breezy';
    return roll > 0.42 ? 'breezy' : 'clear';
  }

  /** closeness: 0 on the first morning, 1 when the monsoon makes landfall. soak: 0 in the open, 1 inside the storm front. */
  update(dt, day, hour, closeness, soak, sky, onThunder) {
    this.kind = this.forced ?? this.forecast(day, hour, closeness);
    const goal = KINDS[this.kind];
    this.soak = soak;
    // Out of the rain and into the light within a second or so; ordinary weather takes its time.
    const crossing = this.forced !== 'storm' && Math.abs(this.now.rain - lerp(goal.rain, FRONT.rain, soak)) > 0.05;
    const k = ease(crossing ? 3.4 : 0.22, dt);
    for (const key of ['cloud', 'gloom', 'rain', 'wind']) this.now[key] = lerp(this.now[key], lerp(goal[key], FRONT[key], soak), k);
    this.wet = lerp(this.wet, this.now.rain > 0.2 ? 1 : 0, ease(this.now.rain > 0.2 ? 0.12 : 0.025, dt));
    worldUniforms.uWind.value = this.now.wind;
    worldUniforms.uWet.value = this.wet;
    worldUniforms.uStorm.value = this.now.gloom;
    this.rain.visible = this.now.rain > 0.03;
    this.rain.material.uniforms.uAmount.value = this.now.rain;
    this.rain.material.uniforms.uLean.value = 0.05 + this.now.wind * 0.16;

    const threat = clamp(closeness);
    if (threat > 0.3 || soak > 0.3 || this.kind === 'storm') this.nextStrike -= dt;
    if (this.nextStrike <= 0) {
      this.flash = 1;
      this.nextStrike = lerp(26, 7, threat) * (0.5 + Math.random());
      onThunder?.(threat);
    }
    this.flash = Math.max(0, this.flash - dt * 2.6);
    sky.uniforms.uFlash.value = this.flash * (0.6 + 0.4 * Math.sin(this.flash * 40));
    sky.uniforms.uCloud.value = this.now.cloud;
    sky.uniforms.uWall.value = 0.22 + threat * 0.78;
  }

  /** How rough the sea is. */
  get swell() {
    return 0.35 + this.now.wind * 0.75;
  }
}
