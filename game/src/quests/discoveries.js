// Odd things worth stopping for. They are never marked until you are close or a nearby light is burning.
import * as THREE from '../../vendor/three.module.min.js';
import { TAU } from '../core/mathTools.js';
import { frond } from '../world/plantShapes.js';
import { Site } from '../places/houseKit.js';

const STONE = '#a9a29a';

export const DISCOVERIES = [
  { id: 'plane', name: 'The Mail Plane', x: -838, z: -560, text: 'The post tried flying once. The letters are still in the hold, and still legible.', draw: mailPlane },
  { id: 'ribs', name: 'Whale Cathedral', x: 128, z: 902, text: 'Stand in the middle and hum. The bones hum back.', draw: whaleRibs },
  { id: 'stones', name: 'The Listening Stones', x: -925, z: 636, text: 'Seven stones, one for each lamp. They lean toward whichever is dark.', draw: standingStones },
  { id: 'cellar', name: 'Smuggler\'s Pantry', x: 975, z: -545, text: 'Forty jars of plum jam and a very apologetic note.', draw: barrels },
  { id: 'phone', name: 'The Lonely Telephone', x: -92, z: -1006, text: 'It rang as you arrived. Someone was just checking.', draw: phoneBox },
  { id: 'spring', name: 'Nine-Toe Spring', x: -190, z: -335, text: 'Hot, shallow, and named after a slow learner.', draw: hotSpring },
  { id: 'cairn', name: 'Summit Cairn', x: -78, z: -142, text: 'Everyone who climbs it adds a stone. You add a stamp.', draw: cairn },
  { id: 'cats', name: 'The Cat Parliament', x: -478, z: 330, text: 'In session since dawn. The motion is fish.', draw: cats },
  { id: 'tram', name: 'The Tram to Nowhere', x: 190, z: 96, text: 'They built one tram, then remembered there were no rails.', draw: tram },
  { id: 'boathouse', name: 'Upside-Down House', x: 452, z: 330, text: 'A boat for a roof. In a flood, the owner intends to simply turn it over.', draw: boatHouse },
  { id: 'painted', name: 'Painted Rocks', x: 420, z: -420, text: 'Each family paints one eye. The island is always watching the weather.', draw: paintedRocks },
  { id: 'chess', name: 'Giant\'s Game', x: 640, z: 640, text: 'Oda plays Mantis. Mantis is winning.', draw: chess },
  { id: 'idol', name: 'The Sleeping Head', x: -505, z: -560, text: 'Moss for a pillow. Whoever carved it stopped to let it rest.', draw: sleepingHead },
  { id: 'swing', name: 'The Long Swing', x: -665, z: -40, text: 'Somebody measured the rope to the exact length of courage.', draw: swing },
  { id: 'bell', name: 'The Drowned Bell', x: 610, z: -110, text: 'It rings under the water at every high tide, politely.', draw: drownedBell },
];

function mailPlane(b) {
  b.at(0, 1, 0, 0.5, () => {
    b.add(new THREE.CylinderGeometry(1.1, 0.45, 9, 10).rotateX(Math.PI / 2), '#d8dfe0', { rx: 0.12, rz: 0.16 });
    b.box(13, 0.22, 1.9, '#ee5a36', { y: 0.7, z: 1.5, rz: 0.16 });
    b.box(4, 0.16, 1.1, '#ee5a36', { y: 0.7, z: -3.9, rz: 0.16 });
    b.box(0.16, 1.9, 1.3, '#23446b', { y: 0.6, z: -4 });
    b.box(1.2, 0.7, 1.5, '#24414f', { y: 0.8, z: 1.9 });
    b.box(0.35, 3.6, 0.12, '#7a5538', { y: -1.8, z: 4.8, rz: 0.7 });
  });
}
function whaleRibs(b) {
  for (let i = 0; i < 8; i++) {
    const r = 3 + Math.sin(((i + 1) / 9) * Math.PI) * 2.6;
    b.torus(r, 0.24, '#fbf4e4', { z: i * 2.3 - 8, y: 0, arc: Math.PI, segments: 14, sy: 1.3 });
  }
  b.ball(2.2, '#fbf4e4', { z: 12, y: 1, sz: 1.7, sy: 0.7 });
}
function standingStones(b) {
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * TAU;
    b.box(1.3, 3.4 + (i % 3), 0.8, STONE, { x: Math.cos(a) * 5.4, z: Math.sin(a) * 5.4, y: -0.5, ry: -a, rx: 0.12 });
    b.ball(0.24, '#8fe8dc', { x: Math.cos(a) * 4.9, z: Math.sin(a) * 4.9, y: 1.9, glow: 2 });
  }
}
function barrels(b) {
  for (let i = 0; i < 7; i++) b.tube(0.5, 0.5, 1.2, i % 2 ? '#9a6a3e' : '#7a5030', { x: (i % 4) * 1.1 - 1.6, z: Math.floor(i / 4) * 1.1, y: 0 });
  b.box(4.6, 0.2, 3, '#7a5538', { y: 2.4, z: 0.4, rx: 0.12 });
  for (const x of [-2.1, 2.1]) b.beam([x, 0, 1.6], [x, 2.5, 1.6], 0.09, '#7a5538');
}
function phoneBox(b) {
  b.box(1.2, 2.8, 1.2, '#2b8f8a', {});
  b.box(0.9, 1.7, 1.24, '#ffe9b0', { y: 0.8, glow: 1.6 });
  b.box(1.24, 1.7, 0.9, '#ffe9b0', { y: 0.8, glow: 1.6 });
  b.cone(1, 0.5, '#2b8f8a', { y: 2.8, sides: 4, ry: Math.PI / 4 });
}
function hotSpring(b) {
  b.tube(3.4, 3.4, 0.35, '#7fdcd0', { y: 0.05, sides: 18, glow: 0.35 });
  for (let i = 0; i < 14; i++) b.rock(0.8 + (i % 3) * 0.2, STONE, { x: Math.cos((i / 14) * TAU) * 3.7, z: Math.sin((i / 14) * TAU) * 3.7, y: 0.1, seed: i % 4 });
}
function cairn(b) {
  for (let i = 0; i < 6; i++) b.rock(1.5 - i * 0.21, STONE, { y: 0.3 + i * 0.85, sy: 0.55, seed: i % 4, ry: i });
  b.beam([0, 4.6, 0], [0, 7, 0], 0.05, '#e9d6a8');
  b.box(1.3, 0.8, 0.04, '#ff6b4a', { x: 0.65, y: 6.1 });
}
function cats(b) {
  const coats = ['#e08a3c', '#3a3a42', '#f2ece0', '#9a8f86', '#c9a27a'];
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * TAU;
    b.at(Math.cos(a) * 2.6, 0, Math.sin(a) * 2.6, -a - Math.PI / 2, () => {
      b.ball(0.24, coats[i % 5], { y: 0.24, sy: 1.25 });
      b.ball(0.17, coats[i % 5], { y: 0.62, z: 0.08 });
      for (const s of [-1, 1]) b.cone(0.06, 0.13, coats[i % 5], { x: s * 0.09, y: 0.73, z: 0.06, sides: 4 });
      b.beam([0, 0.1, -0.2], [0.25, 0.4, -0.35], 0.04, coats[i % 5]);
    });
  }
  b.box(0.9, 0.5, 0.9, '#b98a58', { y: 0 });
  b.ball(0.2, '#9fc4cf', { y: 0.6, sz: 2.2, sy: 0.7 });
}
function tram(b) {
  b.box(2.6, 2.5, 8, '#2b8f8a', { y: 0.7 });
  b.box(2.64, 0.9, 7, '#ffe9b0', { y: 1.8, glow: 0.9 });
  b.box(2.9, 0.25, 8.4, '#fff1d2', { y: 3.2 });
  for (const z of [-2.6, 2.6]) for (const x of [-1, 1]) b.tube(0.42, 0.42, 0.2, '#333', { x, y: 0.4, z, rz: Math.PI / 2 });
}
function boatHouse(b) {
  b.box(4.4, 2.6, 6, '#f2b38a', {});
  b.box(1.1, 2, 0.1, '#23446b', { z: 3.02 });
  b.box(0.1, 1, 1.4, '#ffd27a', { x: 2.22, y: 1, glow: 1.2 });
  b.add(new THREE.SphereGeometry(1, 14, 8, 0, TAU, 0, Math.PI / 2), '#24506e', { y: 2.5, sx: 2.9, sy: 1.9, sz: 5 });
  b.beam([0, 4.4, -4], [0, 4.4, 4], 0.14, '#ee5a36');
}
function paintedRocks(b) {
  for (let i = 0; i < 6; i++) {
    const [x, z, r] = [Math.cos(i * 1.05) * 5, Math.sin(i * 1.05) * 4, 1.4 + (i % 3) * 0.5];
    b.rock(r, ['#e4573d', '#2b8f8a', '#f4b52e'][i % 3], { x, z, y: 0.5, seed: i % 4 });
    b.ball(r * 0.4, '#fff6e4', { x: x * 1.02, z: z + r * 0.85, y: 0.9, sz: 0.4 });
    b.ball(r * 0.2, '#23303f', { x: x * 1.02, z: z + r * 1.02, y: 0.9, sz: 0.4 });
  }
}
function chess(b) {
  for (let i = 0; i < 36; i++) b.box(1.5, 0.12, 1.5, (i + Math.floor(i / 6)) % 2 ? '#f2ece0' : '#3a4652', { x: (i % 6) * 1.5 - 3.75, z: Math.floor(i / 6) * 1.5 - 3.75, y: 0 });
  for (let i = 0; i < 9; i++) {
    const [x, z, c] = [((i * 7) % 6) * 1.5 - 3.75, ((i * 5) % 6) * 1.5 - 3.75, i % 2 ? '#fff6e4' : '#d9483b'];
    b.tube(0.5, 0.22, 1.3 + (i % 3) * 0.4, c, { x, z, y: 0.1 });
    b.ball(0.32, c, { x, z, y: 1.6 + (i % 3) * 0.4 });
  }
}
function sleepingHead(b) {
  b.ball(3.4, '#8f9a86', { y: 1.2, sx: 1.3, sy: 0.95, dark: 0.35 });
  b.box(0.9, 1, 2.2, '#8f9a86', { x: -0.4, y: 1.5, z: 3, rz: 1.4 });
  for (const x of [-1.9, 1.2]) b.beam([x - 0.6, 2.3, 2.75], [x + 0.6, 2.2, 2.8], 0.12, '#55604f');
  b.beam([-0.5, 0.7, 3.1], [1, 0.75, 3], 0.12, '#55604f');
  b.rock(2.4, '#4f9a48', { y: 3.5, sy: 0.4, x: 0.5, z: -0.6, seed: 2 });
}
function swing(b) {
  b.beam([0, -0.5, 0], [1.4, 12, 0], 0.4, '#8a7156');
  b.beam([1.2, 10.5, 0], [6, 11.6, 0], 0.18, '#8a7156');
  for (const z of [-0.4, 0.4]) b.beam([4.6, 11.3, z], [4.6, 0.8, z], 0.03, '#e9d6a8');
  b.box(0.4, 0.08, 1.1, '#e4573d', { x: 4.6, y: 0.75 });
  for (let i = 0; i < 9; i++) b.add(frond(4.4, 1.1, 3, 1.3), '#5fae45', { x: 1.4, y: 12, ry: (i / 9) * TAU });
}
function drownedBell(b) {
  b.tube(1.6, 0.9, 2.2, '#c9963c', { y: -0.4, rz: 0.4, sides: 14 });
  b.torus(1.6, 0.16, '#a87a2c', { y: -0.4, rx: Math.PI / 2, rz: 0.4 });
  for (const s of [-1, 1]) b.beam([s * 2.4, -2, 0], [0, 4.4, 0], 0.16, '#7a5538');
}

export class Discoveries {
  constructor(world) {
    this.world = world;
    for (const d of DISCOVERIES) {
      const site = new Site(world, d.id);
      d.y = world.field.sample(d.x, d.z);
      site.b.at(d.x, d.y, d.z, (d.x * 7 + d.z) % 6, () => d.draw(site.b));
      site.finish(520);
      world.collision.keepClear(d.x, d.z, 9);
    }
  }

  /** A place shows on the map once found, or as a question mark when hinted. */
  isHinted(d, body, journey, lighthouses) {
    if (journey.spied.includes(d.id) || Math.hypot(d.x - body.x, d.z - body.z) < 230) return true;
    return lighthouses.towers.some((t) => journey.lit.includes(t.spec.id) && Math.hypot(d.x - t.spec.x, d.z - t.spec.z) < 480);
  }

  update(game) {
    const { journey } = game;
    const p = game.body.position;
    for (const d of DISCOVERIES) {
      if (journey.found.includes(d.id) || Math.hypot(d.x - p.x, d.z - p.z) > 15) continue;
      journey.found.push(d.id);
      journey.coins += 12;
      game.rewards.add(40, 'discovery');
      game.audio.chime('discover');
      game.ui.hud.banner(d.name, `${d.text}  (+12 coins)`);
      game.save();
    }
  }
}
