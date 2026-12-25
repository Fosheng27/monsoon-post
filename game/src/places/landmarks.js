// The seven giants of Pelita: each one tall, strange and readable as a silhouette from across the map.
import * as THREE from '../../vendor/three.module.min.js';
import { TAU, lerp } from '../core/mathTools.js';
import { materials } from '../core/materials.js';
import { MeshBuilder } from '../core/meshBuilder.js';
import { LANDMARKS } from '../world/regions.js';
import { lanternString } from './houseKit.js';

const spinning = (draw) => {
  const b = new MeshBuilder();
  draw(b);
  return b.mesh(materials.solid);
};

/** Port Semaya: a tiered bell tower with a giant fish skeleton for a weathervane. */
function fishboneTower(b, add) {
  b.box(11, 3, 11, '#b8aa98', { y: -2 });
  b.box(13, 0.5, 13, '#d8cbb4', { y: 0.8 });
  const tiers = [[8.6, 13], [7.2, 11], [5.8, 9]];
  let y = 1.2;
  tiers.forEach(([w, h], i) => {
    b.box(w, h, w, '#fff1d6', { y, dark: 0.14 });
    for (const a of [-1, 1]) for (const c of [-1, 1]) b.box(0.8, h, 0.8, '#d9643f', { x: (a * w) / 2, y, z: (c * w) / 2 });
    for (let f = 0; f < 4; f++) {
      b.at(0, y, 0, f * (TAU / 4), (s) => {
        for (const k of [-1, 0, 1]) s.box(0.9, h * 0.34, 0.12, '#ffd27a', { x: k * w * 0.26, y: h * 0.42, z: w / 2, glow: 1.3 });
        if (i === 0) s.box(2.2, 4, 0.2, '#7c3a2a', { y: 0, z: w / 2 });
        if (i === 1) {
          s.tube(2.1, 2.1, 0.3, '#23446b', { y: h * 0.42, z: w / 2, rx: Math.PI / 2, sides: 20 });
          s.tube(1.8, 1.8, 0.34, '#fff6e4', { y: h * 0.42, z: w / 2, rx: Math.PI / 2, sides: 20, glow: 0.8 });
          s.box(0.16, 1.4, 0.1, '#23446b', { y: h * 0.42, z: w / 2 + 0.36 });
          s.box(1, 0.16, 0.1, '#23446b', { x: 0.45, y: h * 0.42, z: w / 2 + 0.36 });
        }
      });
    }
    y += h;
    b.cone(w * 0.98, 2.6, '#c8462f', { y: y - 0.2, sides: 4, ry: Math.PI / 4 });
    b.box(w * 0.7, 1.6, w * 0.7, '#fff1d6', { y: y + 0.6 });
    y += 1.6;
  });
  b.cone(3.4, 5, '#c8462f', { y, sides: 4, ry: Math.PI / 4 });
  b.beam([0, y + 4, 0], [0, y + 9, 0], 0.18, '#ffd45e');
  const fish = spinning((f) => {
    const bone = '#fffaf0';
    f.beam([0, 0, -5.4], [0, 0.4, 5], 0.24, bone);
    for (let i = 0; i < 8; i++) {
      const z = -3.8 + i * 1.02;
      const r = 2.5 * Math.sin(((i + 1.8) / 10) * Math.PI);
      f.beam([0, 0.1, z], [0, r, z - 0.8], 0.13, bone);
      f.beam([0, 0.1, z], [0, -r * 0.9, z - 0.8], 0.13, bone);
    }
    f.cone(1.7, 3.5, bone, { z: 4.4, y: 0.4, rx: Math.PI / 2, sides: 6, sz: 0.5 });
    f.ball(0.4, '#23446b', { x: 0.45, y: 0.8, z: 5.3 });
    f.ball(0.4, '#23446b', { x: -0.45, y: 0.8, z: 5.3 });
    for (const s of [-1, 1]) f.beam([0, 0, -5.2], [0, s * 2.3, -7.4], 0.22, bone);
  });
  add(fish, 0, y + 9.6, 0, (t) => (fish.rotation.y = 0.9 + Math.sin(t * 0.23) * 0.7));
  return 5.6;
}

/** Thousand Steps: a bamboo water wheel as tall as a church. */
function skyWheel(b, add) {
  const hub = 31;
  for (const s of [-1, 1]) {
    for (const k of [-1, 1]) b.beam([s * 4.6, -4, k * 15], [s * 2.8, hub, 0], 0.62, '#9a7040');
    b.beam([s * 4.1, 8, -10.6], [s * 4.1, 8, 10.6], 0.4, '#9a7040');
    b.beam([s * 3.6, 17, -6.4], [s * 3.6, 17, 6.4], 0.36, '#9a7040');
    b.box(2.4, 3, 2.4, '#a59a8c', { x: s * 4.6, y: -2.5, z: 15 });
    b.box(2.4, 3, 2.4, '#a59a8c', { x: s * 4.6, y: -2.5, z: -15 });
  }
  b.box(5, 1.2, 40, '#8d6a45', { y: 0.2, z: 2 });
  b.box(4, 0.3, 39, '#7fc4c0', { y: 1.3, z: 2 });
  const wheel = spinning((w) => {
    const radius = 26;
    for (const s of [-1.5, 1.5]) {
      w.torus(radius, 0.42, '#d9a85a', { x: s, ry: Math.PI / 2, segments: 48 });
      w.torus(radius * 0.62, 0.26, '#c18f45', { x: s, ry: Math.PI / 2, segments: 36 });
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * TAU;
        w.beam([s, 0, 0], [s, Math.sin(a) * radius, Math.cos(a) * radius], 0.2, '#e3bb72');
      }
    }
    for (let i = 0; i < 32; i++) {
      const a = (i / 32) * TAU;
      w.box(3.8, 0.7, 2.2, i % 4 ? '#c18f45' : '#e4573d', { y: Math.sin(a) * radius, z: Math.cos(a) * radius, rx: -a });
    }
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) / 8) * TAU;
      w.ball(0.55, '#ffd98a', { x: 1.9, y: Math.sin(a) * radius, z: Math.cos(a) * radius, glow: 2 });
    }
    w.tube(1.3, 1.3, 7, '#7a5538', { rz: Math.PI / 2, x: 3.5 });
  });
  add(wheel, 0, hub, 0, (t) => (wheel.rotation.x = -t * 0.11));
  return 0;
}

/** The Green Hush: a banyan old enough to have its own weather. */
function grandmotherBanyan(b) {
  const bark = '#8a7156';
  for (let i = 0; i < 13; i++) {
    const a = (i / 13) * TAU;
    const r = 8 + (i % 3) * 3;
    b.beam([Math.cos(a) * r, -3, Math.sin(a) * r], [Math.cos(a + 0.5) * 3.4, 15, Math.sin(a + 0.5) * 3.4], 1.5, bark, { sides: 7 });
    b.beam([Math.cos(a + 0.5) * 3.4, 14, Math.sin(a + 0.5) * 3.4], [Math.cos(a) * 3, 40, Math.sin(a) * 3], 1.6, bark, { sides: 7 });
  }
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU + 0.2;
    const reach = 23 + (i % 3) * 5;
    const high = 45 + (i % 4) * 4;
    b.beam([0, 33, 0], [Math.cos(a) * reach, high, Math.sin(a) * reach], 1.3, bark, { sides: 6 });
    b.rock(13 + (i % 3) * 2.4, ['#3c8a45', '#4a9d4a', '#2f7a42'][i % 3], { x: Math.cos(a) * reach, y: high + 4, z: Math.sin(a) * reach, sy: 0.5, seed: i, detail: 2, dark: 0.45 });
    for (let k = 0; k < 4; k++) {
      const [x, z] = [Math.cos(a + k * 0.14 - 0.2) * (reach - 7 + k * 4), Math.sin(a + k * 0.14 - 0.2) * (reach - 7 + k * 4)];
      const drop = k % 2 ? 0 : 14 + k * 3;
      b.beam([x, high, z], [x * 0.98, drop - 2, z * 0.98], k % 2 ? 0.4 : 0.13, bark, { sides: 5 });
      if (k === 2) b.ball(0.9, '#ffcf6e', { x: x * 0.98, y: drop - 2.6, z: z * 0.98, glow: 2.2, sy: 1.25 });
    }
  }
  b.rock(20, '#4a9d4a', { y: 60, sy: 0.55, seed: 11, detail: 2, dark: 0.42 });
  b.rock(13, '#64b357', { y: 68, x: 4, sy: 0.6, seed: 12, detail: 2, dark: 0.36 });
  b.torus(8, 0.35, '#e4573d', { y: 9, rx: Math.PI / 2, segments: 20 });
  for (let i = 0; i < 14; i++) b.box(0.8, 1.7, 0.08, '#fff6e4', { x: Math.cos((i / 14) * TAU) * 8.3, z: Math.sin((i / 14) * TAU) * 8.3, y: 7.1, ry: -(i / 14) * TAU + Math.PI / 2 });
  return 8.5;
}

/** Kite Saddle: two carved pillars, a stone ring, and a fan the size of a house. */
function windGate(b, add) {
  for (const s of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const w = 7.4 - i * 0.42;
      b.box(w, 4.5, w, i % 2 ? '#b9adb5' : '#a89ba6', { x: s * (15 - i * 0.28), y: -4 + i * 4.4, ry: i * 0.1 * s, dark: 0.12 });
      if (i % 3 === 1) b.box(w + 0.8, 0.7, w + 0.8, '#6a55b8', { x: s * (15 - i * 0.28), y: -0.4 + i * 4.4, ry: i * 0.1 * s });
    }
    b.cone(4.4, 5, '#6a55b8', { x: s * 12.6, y: 36, sides: 4, ry: Math.PI / 4 });
    b.beam([s * 12.6, 40, 0], [s * 12.6, 47, 0], 0.16, '#ffd45e');
  }
  b.box(29, 3.6, 4.4, '#b9adb5', { y: 28.4 });
  b.box(32, 1.1, 5.4, '#6a55b8', { y: 32 });
  b.torus(8.8, 1, '#a89ba6', { y: 40.5, segments: 32 });
  const fan = spinning((f) => {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * TAU;
      f.at(0, 0, 0, 0, () => f.box(2.6, 7.2, 0.2, ['#ff6b4a', '#ffd45e', '#fff6e4'][i % 3], { rz: a, x: -Math.sin(a) * 0.8, y: Math.cos(a) * 0.8, ry: 0 }));
    }
    f.ball(1.2, '#ffd45e', { sz: 0.7 });
  });
  add(fan, 0, 40.5, 0, (t, dt, wind) => (fan.rotation.z -= dt * (0.6 + wind * 1.6)));
  lanternString(b, [-12.6, 42, 0], [-46, 16, 26], 11, 3);
  lanternString(b, [12.6, 42, 0], [44, 22, -22], 11, 3);
  return -1;
}

/** Stiltroot: a heron carved from one white rock, asleep on one leg in the shallows. */
function stoneHeron(b) {
  const stone = '#eee8da';
  b.rock(9, '#8f9a86', { y: -2.5, sy: 0.45, seed: 3, detail: 2 });
  b.beam([0, 0, 0], [0.6, 30, 0], 1.15, '#c9bfae', { sides: 8 });
  b.beam([0.6, 29, 0], [5, 19, 3.6], 0.8, '#c9bfae', { sides: 8 });
  b.beam([5, 19, 3.6], [1, 24, 6.5], 0.55, '#c9bfae', { sides: 6 });
  for (const a of [-0.7, 0, 0.7, Math.PI]) b.beam([0, 1.8, 0], [Math.sin(a) * 6, 1.4, Math.cos(a) * 6], 0.6, '#c9bfae');
  b.ball(7, stone, { y: 36, z: -1, sx: 0.8, sy: 0.82, sz: 1.35, rx: -0.3, detail: 18, dark: 0.3 });
  for (const s of [-1, 1]) {
    b.ball(6.2, '#b9c6c9', { x: s * 3, y: 36.4, z: -3, sx: 0.5, sy: 0.72, sz: 1.42, rx: -0.38, detail: 16, dark: 0.3 });
    for (let i = 0; i < 4; i++) b.beam([s * 3.2, 34 - i, -8 - i * 0.6], [s * 1.2, 27 - i * 1.1, -14 - i], 0.8, '#93a5ab', { sides: 5 });
  }
  const neck = [[0, 40, 5.5], [0, 44, 8.6], [0, 48.5, 7.6], [0, 52.5, 4.8], [0, 56.5, 5.2], [0, 58.4, 7.4]];
  for (let i = 0; i < neck.length - 1; i++) {
    b.beam(neck[i], neck[i + 1], lerp(2.7, 1.5, i / 4), stone, { sides: 10 });
    b.ball(lerp(2.7, 1.5, i / 4), stone, { x: neck[i + 1][0], y: neck[i + 1][1], z: neck[i + 1][2] });
  }
  b.ball(2.3, stone, { y: 58.8, z: 8, sz: 1.35, sy: 0.9 });
  b.cone(1.05, 11.5, '#f0a93c', { y: 58.4, z: 10, rx: Math.PI / 2 + 0.16, sides: 6 });
  for (const s of [-1, 1]) {
    b.ball(0.55, '#ffcf6e', { x: s * 1.9, y: 59.4, z: 9.2, glow: 2.4 });
    b.beam([s * 1.2, 60.2, 8], [s * 2.2, 60.4, -1.5], 0.42, '#23446b');
  }
  return 3;
}

/** Long Amber: a freighter that a storm stood on end, and nobody dared push over. */
function standingShip(b) {
  b.rock(13, '#e8cf96', { y: -4, sy: 0.4, seed: 5, detail: 2 });
  b.at(0, 0, 0, 0.5, () => {
    const sections = [[0, 6.4, 5.4], [8, 7.6, 6], [20, 8, 6.2], [34, 8, 6.2], [46, 7.2, 5.4], [56, 4.8, 3.6], [63, 1.6, 1.4], [67, 0.25, 0.3]];
    const tilt = (y) => y * 0.13;
    for (let i = 0; i < sections.length - 1; i++) {
      const [y0, w0, d0] = sections[i];
      const [y1, w1, d1] = sections[i + 1];
      const shell = new THREE.CylinderGeometry(1, 1, 1, 10, 1).translate(0, 0.5, 0);
      const p = shell.attributes.position;
      for (let k = 0; k < p.count; k++) {
        const top = p.getY(k) > 0.5;
        p.setXYZ(k, p.getX(k) * (top ? w1 : w0) + tilt(top ? y1 : y0), top ? y1 : y0, p.getZ(k) * (top ? d1 : d0));
      }
      shell.computeVertexNormals();
      b.add(shell, i < 2 ? '#a4482f' : i < 5 ? '#24506e' : '#fff1d6', { dark: 0.1 });
    }
    for (const y of [16, 45]) b.tube(8.35, 8.35, 1, '#fff1d6', { y, x: tilt(y), sides: 20, sz: 6.5 });
    b.box(9, 11, 6, '#fff1d6', { x: tilt(12), y: 8, z: 7.4, rz: -0.13 });
    b.box(7, 5, 4, '#f4b52e', { x: tilt(20), y: 19, z: 7.6, rz: -0.13 });
    b.tube(1.9, 1.7, 7, '#e4573d', { x: tilt(17), y: 15, z: 10, rx: Math.PI / 2 });
    b.tube(1.95, 1.95, 1.4, '#23303f', { x: tilt(17), y: 15, z: 16, rx: Math.PI / 2 });
    b.beam([tilt(38), 38, 5], [tilt(44), 41, 21], 0.35, '#e9d6a8');
    b.beam([tilt(50), 52, 4], [tilt(44), 41, 21], 0.08, '#3a2c28');
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) b.ball(0.62, '#ffd98a', { x: tilt(22 + i * 2.8) + s * 6.3, y: 22 + i * 2.8, z: 3.9, glow: 1.9, detail: 8 });
    for (const s of [-1, 1]) b.beam([tilt(54) + s * 4.6, 54, 2.6], [tilt(47) + s * 5.8, 45.5, 5], 0.4, '#23303f');
    lanternString(b, [tilt(44), 41, 21], [22, 3, 27], 11, 3);
    lanternString(b, [tilt(44), 41, 21], [-17, 3, 30], 11, 3);
  });
  return 9;
}

/** Ironheron Docks: the last working crane in the isles, bent like a praying insect. */
function bigMantis(b, add) {
  const paint = '#f0522e';
  const dark = '#27343f';
  for (const x of [-8, 8]) {
    for (const z of [-7, 7]) {
      b.box(3.2, 1.8, 4.4, dark, { x, y: -0.4, z });
      b.beam([x, 1, z], [x * 0.62, 30, z * 0.62], 0.95, paint, { sides: 4 });
    }
    b.beam([x, 5, -6.6], [x * 0.75, 21, 5], 0.4, paint, { sides: 4 });
    b.beam([x, 5, 6.6], [x * 0.75, 21, -5], 0.4, paint, { sides: 4 });
  }
  for (const z of [-5.3, 5.3]) b.beam([-6, 18, z], [6, 18, z], 0.5, paint, { sides: 4 });
  b.box(14, 1.6, 12, dark, { y: 29.5 });
  const top = spinning((c) => {
    c.box(7, 5.5, 11, paint, { y: 0.6, z: -4 });
    c.box(5.6, 4, 5, '#fff1d6', { y: 1, z: 4 });
    for (const s of [-1, 1]) c.ball(1.5, '#ffe08a', { x: s * 2.6, y: 4.4, z: 6, glow: 2.4 });
    c.box(6, 3.5, 4, dark, { y: 1, z: -11 });
    const rail = (a, d, r) => {
      for (const s of [-1.5, 1.5]) c.beam([s, a[1], a[0]], [s * 0.6, d[1], d[0]], r, paint, { sides: 4 });
    };
    rail([-2, 6], [15, 31], 0.65);
    rail([1.5, 5], [17.5, 28.5], 0.5);
    rail([15, 31], [38, 21], 0.58);
    rail([17.5, 28.5], [38, 21], 0.42);
    for (let i = 0; i < 6; i++) {
      const t = i / 6;
      c.beam([1.4, 6 + t * 25, -2 + t * 17], [-1.4, 5 + (t + 0.16) * 23.5, 1.5 + (t + 0.16) * 16], 0.18, '#ffd45e', { sides: 4 });
      c.beam([0.9, 31 - t * 10, 15 + t * 23], [-0.9, 28.5 - (t + 0.16) * 7.5, 17.5 + (t + 0.16) * 20.5], 0.16, '#ffd45e', { sides: 4 });
    }
    c.beam([0, 31, 15], [0, 11, -9], 0.14, dark);
    c.beam([0, 21, 38], [0, -2, 38], 0.1, dark);
    c.box(6, 2.6, 2.6, '#2b8f8a', { y: -4.6, z: 38 });
    c.ball(0.7, '#ff5140', { y: 32, z: 15, glow: 3 });
  });
  add(top, 0, 31, 0, (t) => (top.rotation.y = 2.4 + Math.sin(t * 0.06) * 0.75));
  return -2;
}

const MAKERS = { fishbone: fishboneTower, skywheel: skyWheel, banyan: grandmotherBanyan, windgate: windGate, heron: stoneHeron, ship: standingShip, mantis: bigMantis };

export class Landmarks {
  constructor(world) {
    this.moving = [];
    for (const spec of LANDMARKS) {
      const near = world.roads.nearestAnywhere(spec.x, spec.z).p;
      const turn = spec.id === 'windgate' ? Math.atan2(near.dx, near.dz) : Math.atan2(near.x - spec.x, near.z - spec.z);
      const side = spec.id === 'heron' ? 1.2 : 0;
      const y = spec.id === 'heron' ? -0.6 : spec.id === 'windgate' ? near.y : world.field.sample(spec.x, spec.z);
      spec.y = y;
      const holder = new THREE.Group();
      holder.position.set(spec.x, y, spec.z);
      holder.rotation.y = turn + side;
      const b = new MeshBuilder();
      const solid = MAKERS[spec.id](b, (mesh, mx, my, mz, tick) => {
        mesh.position.set(mx, my, mz);
        holder.add(mesh);
        this.moving.push(tick);
      });
      holder.add(b.mesh(materials.solid));
      world.scene.add(holder);
      this.blockGround(world.collision, spec, turn, solid);
    }
  }

  blockGround(collision, spec, turn, solid) {
    const spot = (side, ahead) => [spec.x + Math.cos(turn) * side + Math.sin(turn) * ahead, spec.z - Math.sin(turn) * side + Math.cos(turn) * ahead];
    if (solid > 0) collision.addPost(spec.x, spec.z, solid);
    if (spec.id === 'windgate') for (const s of [-15, 15]) collision.addPost(...spot(s, 0), 4);
    if (spec.id === 'mantis') for (const x of [-8, 8]) for (const z of [-7, 7]) collision.addWall(...spot(x, z), 1.7, 2.2, turn);
    if (spec.id === 'skywheel') {
      collision.addWall(...spot(0, 2), 2.5, 20, turn, -50, spec.y + 6);
      for (const x of [-4.6, 4.6]) for (const z of [-15, 15]) collision.addPost(...spot(x, z), 1.5);
    }
    collision.keepClear(spec.x, spec.z, { banyan: 17, skywheel: 24, ship: 24, mantis: 18, windgate: 20 }[spec.id] ?? 12);
  }

  update(time, dt, wind) {
    for (const tick of this.moving) tick(time, dt, wind);
  }
}
