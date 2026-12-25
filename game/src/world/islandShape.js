// The raw shape of the islands as pure functions of position, before any road is cut into it.
import { clamp, lerp, smoothstep } from '../core/mathTools.js';
import { layeredNoise, noise, ridgeNoise } from '../core/random.js';
import { LIGHTHOUSES, regionById } from './regions.js';

const ISLANDS = [
  // x, z, radiusX, radiusZ
  [-330, 60, 480, 430], [-330, -400, 340, 300], [90, -250, 520, 420], [250, 130, 420, 330], [540, -230, 270, 270],
  [720, 600, 230, 170], [-255, 850, 95, 80], [620, -845, 120, 95], [-860, -620, 130, 105], [1010, 80, 88, 78],
  [-930, 640, 70, 60], [130, 900, 60, 46], [980, -560, 74, 90], [-90, -1010, 80, 56],
  [-802, 246, 114, 66],
];
const BAYS = [
  [330, 575, 250, 135], [-640, 470, 190, 118], [905, 725, 120, 90], [800, -170, 150, 95], [-70, -640, 95, 130],
  [-790, -170, 150, 110], [-120, 530, 120, 95], [700, 160, 110, 130],
];
const PEAKS = [
  // x, z, radius, height
  [-75, -140, 270, 205], [228, -425, 235, 232], [70, -275, 310, 32], [-255, 850, 60, 26], [620, -845, 75, 34],
  [-860, -620, 100, 62], [1010, 80, 58, 40], [-930, 640, 50, 24], [980, -560, 60, 38], [-90, -1010, 54, 30], [-742, 214, 100, 7],
];

const smoothMax = (a, b, k) => {
  const h = clamp(0.5 + (0.5 * (a - b)) / k);
  return lerp(b, a, h) + k * h * (1 - h);
};

/** Roughly how many metres inland a point is; negative out at sea. */
export function inlandDistance(x, z) {
  const wx = x + noise(x / 170, z / 170, 5) * 52 + noise(x / 58, z / 58, 6) * 15;
  const wz = z + noise(x / 170, z / 170, 7) * 52 + noise(x / 58, z / 58, 8) * 15;
  let d = -900;
  for (const [cx, cz, rx, rz] of ISLANDS) {
    const r = Math.min(rx, rz);
    d = smoothMax(d, (1 - Math.hypot((wx - cx) / rx, (wz - cz) / rz)) * r, 30);
  }
  for (const [cx, cz, rx, rz] of BAYS) {
    const bay = (1 - Math.hypot((wx - cx) / rx, (wz - cz) / rz)) * Math.min(rx, rz);
    d = -smoothMax(-d, bay, 24);
  }
  return d;
}

/** 0..1 strength of a region at a point. */
export function regionMask(id, x, z, inner = 0.55, outer = 1.1) {
  const r = regionById(id);
  return 1 - smoothstep(inner, outer, Math.hypot(x - r.x, z - r.z) / r.radius);
}

/** Rise of one step, metres of hillside for a full step, and the width of one paddy along it. */
export const PADDY = { step: 4.6, run: 36, width: 27 };

/** Smooth coordinates of the Thousand Steps: how many steps up, and how many paddies along the hill. */
export function stepsAt(x, z) {
  const climb = clamp((x + 640) / 400) * 40 + clamp((60 - z) / 330) * 26 + noise(x / 105, z / 105, 41) * 11 + 10;
  return [climb / PADDY.step, (x * 0.62 + z * 0.785 + noise(x / 60, z / 60, 44) * 9) / PADDY.width];
}

/** What grows in the paddy at a point: 0 to 1, the same number the ground shader works out. */
export function cropAt(x, z) {
  const [climb, side] = stepsAt(x, z);
  const base = Math.floor(climb);
  const plot = Math.floor(side + base * 0.37 + 0.5) * 7 + base * 13 + (climb - base > 0.43 ? 5 : 0);
  return (((plot * 0.754877) % 1) + 1) % 1;
}

function terraceHeight(x, z) {
  const [climb] = stepsAt(x, z);
  const base = Math.floor(climb);
  return (base + smoothstep(0.7, 1, climb - base)) * PADDY.step;
}

/** Winds from the Stiltroot landing out through the mangroves, so a mail boat can always reach the sea. */
const BOAT_CHANNEL = [[530, -172], [566, -160], [610, -158], [655, -180], [700, -200], [790, -212]];

function dredgeBoatChannel(x, z, h) {
  if (x < 500 || x > 820 || z < -250 || z > -120 || h < -2.8) return h;
  let away = Infinity;
  for (let i = 1; i < BOAT_CHANNEL.length; i++) {
    const [[ax, az], [bx, bz]] = [BOAT_CHANNEL[i - 1], BOAT_CHANNEL[i]];
    const [dx, dz] = [bx - ax, bz - az];
    const t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz));
    away = Math.min(away, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return lerp(-2.8, h, smoothstep(19, 34, away));
}

export function rawHeight(x, z) {
  const inland = inlandDistance(x, z);
  if (inland < 0) {
    const sea = -inland;
    return dredgeBoatChannel(x, z, -(Math.min(sea, 60) * 0.045 + smoothstep(20, 260, sea) * 34));
  }
  let h = Math.min(inland, 46) * 0.062;
  h += smoothstep(34, 210, inland) * (13 + layeredNoise(x / 210, z / 210, 4, 21) * 20);
  h += smoothstep(20, 90, inland) * layeredNoise(x / 46, z / 46, 3, 25) * 2.4;
  for (const [px, pz, radius, height] of PEAKS) {
    const t = 1 - Math.hypot(x - px, z - pz) / radius;
    if (t <= 0) continue;
    const ridges = 0.72 + ridgeNoise(x / 125, z / 125, 4, 61) * 0.5;
    h += Math.pow(t, 1.55) * height * lerp(1, ridges, Math.min(1, height / 120)) * smoothstep(0, 24, inland);
  }

  const terraces = regionMask('terraces', x, z, 0.6, 1.15) * smoothstep(60, 130, inland);
  if (terraces > 0) h = lerp(h, terraceHeight(x, z), terraces);
  const town = regionMask('town', x, z, 0.62, 1.2);
  if (town > 0) h = lerp(h, Math.min(h, 3.4 + inland * 0.016), town);
  const mangroves = regionMask('mangroves', x + noise(x / 60, z / 60, 83) * 45, z + noise(x / 60, z / 60, 84) * 45, 0.7, 1.12);
  if (mangroves > 0) h = lerp(h, -0.1 + layeredNoise(x / 38, z / 38, 3, 81) * 2.9, mangroves);
  h = dredgeBoatChannel(x, z, h);
  const beach = regionMask('beach', x, z, 0.5, 1.15);
  if (beach > 0) h = lerp(h, Math.min(h, inland * 0.055 + Math.max(0, noise(x / 24, z / 24, 91)) * 1.1), beach);
  const harbour = regionMask('harbour', x, z, 0.8, 1.35);
  if (harbour > 0) h = lerp(h, Math.min(3.6, inland * 0.4), harbour);
  return h;
}

/** Level the ground each lighthouse stands on. */
export function levelLighthouseSites(field) {
  for (const l of LIGHTHOUSES) {
    const y = Math.max(2.6, field.sample(l.x, l.z) - (l.reach === 'climb' ? 9 : 0));
    l.y = y;
    field.flatten(l.x, l.z, 9, 26, y);
  }
}
