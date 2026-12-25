// The clock and the light: hour by hour colours for sky, sun, fog and shade.
import * as THREE from '../../vendor/three.module.min.js';
import { clamp, lerp, smoothstep } from '../core/mathTools.js';
import { worldUniforms } from '../core/materials.js';

/** Real seconds in one island day. */
export const DAY_SECONDS = 660;

const HOURS = [
  // hour, sky top, horizon, sun colour, sun power, shade from sky, bounce from ground, shade power
  [0, '#10244f', '#31527f', '#a9c4f5', 1.5, '#6685c4', '#2c3b54', 1.25],
  [4.6, '#142a58', '#42608e', '#a9c4f5', 1.2, '#6a86c0', '#2f3d58', 1.2],
  [6, '#3c68a8', '#ffb98a', '#ffb070', 1.3, '#93a0cc', '#6c5a58', 1.15],
  [7.6, '#3b86cf', '#f7dcb4', '#ffd595', 2.9, '#93b4ea', '#7d6d58', 1.1],
  [11, '#2478cf', '#b4def0', '#ffebc4', 3.5, '#98c0f2', '#7f7a5c', 1.14],
  [14.5, '#2a7fd0', '#bfe2ea', '#ffe6b8', 3.45, '#98bef2', '#7f785a', 1.1],
  [16.6, '#3a7fc4', '#ffe0a8', '#ffc67a', 3.3, '#93aee4', '#806a56', 1.05],
  [17.9, '#4470b0', '#ffb070', '#ff9c58', 2.0, '#a3a3cc', '#7c6258', 1.15],
  [18.9, '#294a86', '#e08e78', '#ff9470', 0.8, '#7886bc', '#4a4358', 1.15],
  [20, '#15295a', '#416092', '#a9c4f5', 1.2, '#6a86c4', '#2f3d58', 1.25],
  [24, '#10244f', '#31527f', '#a9c4f5', 1.5, '#6685c4', '#2c3b54', 1.25],
].map((row) => row.map((v) => (typeof v === 'string' ? new THREE.Color(v) : v)));

const gloomTop = new THREE.Color('#4a5a6c');
const gloomHorizon = new THREE.Color('#8b9aa4');

/** Half the width of the ground that gets sharp shadows, in metres. */
const REACH = 70;

export class DayNight {
  constructor(scene) {
    this.sun = new THREE.DirectionalLight('#ffffff', 3);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.35;
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -REACH;
    cam.right = cam.top = REACH;
    cam.near = 10;
    cam.far = 520;
    this.shade = new THREE.HemisphereLight('#ffffff', '#ffffff', 1);
    scene.add(this.sun, this.sun.target, this.shade);
    scene.fog = new THREE.FogExp2('#bfe3ee', 0.0006);
    this.scene = scene;
    this.light = new THREE.Color();
    this.night = 0;
    this.direction = new THREE.Vector3();
  }

  /** hour 0..24; gloom 0..1 greys the sky under cloud and rain. */
  update(hour, gloom, focus, sky) {
    let i = 0;
    while (i < HOURS.length - 2 && HOURS[i + 1][0] <= hour) i++;
    const [a, b] = [HOURS[i], HOURS[i + 1]];
    const t = clamp((hour - a[0]) / (b[0] - a[0]));
    const u = worldUniforms;
    u.uSkyTop.value.lerpColors(a[1], b[1], t);
    u.uHorizon.value.lerpColors(a[2], b[2], t);
    this.sun.color.lerpColors(a[3], b[3], t);
    this.night = 1 - smoothstep(5.2, 6.7, hour) * (1 - smoothstep(18, 19.4, hour));
    const dim = 1 - this.night * 0.82;
    u.uSkyTop.value.lerp(gloomTop.clone().multiplyScalar(dim), gloom * 0.82);
    u.uHorizon.value.lerp(gloomHorizon.clone().multiplyScalar(dim), gloom * 0.78);
    this.sun.intensity = lerp(a[4], b[4], t) * (1 - gloom * 0.72);
    this.shade.color.lerpColors(a[5], b[5], t);
    // Rain at night still leaves enough light to drive by.
    this.shade.groundColor.lerpColors(a[6], b[6], t);
    this.shade.intensity = lerp(a[7], b[7], t) * (1 + gloom * 0.25) * lerp(1.95, 1.7, this.night) * (1 + this.night * gloom * 0.9);
    u.uNight.value = Math.max(this.night, gloom * 0.55);
    u.uSunColor.value.copy(this.sun.color).multiplyScalar(this.night > 0.6 ? 0.25 : 1 - gloom * 0.85);

    // By day the light follows the sun, by night the moon; both arc from east to west over the south.
    const sunAngle = ((hour - 6) / 12) * Math.PI;
    const moonAngle = ((((hour + 6) % 24) - 0) / 12) * Math.PI;
    const arc = (out, angle) => out.set(Math.cos(angle), Math.max(Math.sin(angle), -0.4), 0.42).normalize();
    const sunUp = Math.sin(sunAngle) > 0.02;
    arc(this.direction, sunUp ? sunAngle : moonAngle);
    arc(u.uSunDir.value, sunUp ? sunAngle : moonAngle);
    arc(sky.uniforms.uMoonDir.value, moonAngle);
    this.direction.y = Math.max(this.direction.y, 0.17);
    this.direction.normalize();
    const cell = (REACH * 2) / 2048;
    const fx = Math.round(focus.x / cell) * cell;
    const fz = Math.round(focus.z / cell) * cell;
    this.sun.target.position.set(fx, focus.y, fz);
    this.sun.position.copy(this.sun.target.position).addScaledVector(this.direction, 260);

    // Haze takes a little blue from the sky above, so far hills step back from near ones.
    this.scene.fog.color.copy(u.uHorizon.value).lerp(u.uSkyTop.value, 0.2);
    this.scene.fog.density = lerp(0.00068, 0.0018, gloom * gloom);
    this.light.copy(this.sun.color).multiplyScalar(this.sun.intensity * 0.2).add(this.shade.color.clone().multiplyScalar(this.shade.intensity * 0.32));
    sky.uniforms.uCloudLight.value.copy(this.sun.color).multiplyScalar(0.35 + this.sun.intensity * 0.22).lerp(gloomHorizon, gloom * 0.6);
    sky.uniforms.uCloudShade.value.copy(u.uHorizon.value).lerp(u.uSkyTop.value, 0.45).multiplyScalar(1 - gloom * 0.25);
  }
}
