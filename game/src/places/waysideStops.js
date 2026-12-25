// Small stops along the ring road: the rice farm, jungle camp, saddle station, stilt village and beach bar.
import { seededRandom } from '../core/random.js';
import { LIGHTHOUSES } from '../world/regions.js';
import { ROOFS, Site, WALLS, besideRoad, crates, findShore, house, lampPost, lanternString, offset, pier, signBoard, stall } from './houseKit.js';

const front = (spot, ahead = 5.4) => ({ ...offset(spot.x, spot.z, spot.turn, 0, ahead), turn: spot.turn });

function riceFarm(world) {
  const site = new Site(world, 'terraces');
  const { roads, field, collision } = world;
  const barn = besideRoad(roads, -470, -45, 12);
  house(site, barn.x, barn.z, barn.turn, { w: 8, d: 6.5, wall: '#f7d27c', roof: '#8a5a3c', shop: '#7cc04a' });
  world.spots.terraces = front(barn);
  const sign = besideRoad(roads, -500, -8, 7.5);
  signBoard(site, sign.x, sign.z, sign.turn, 'Thousand Steps', 'rice, rain and patience');
  const random = seededRandom(12);
  let huts = 0;
  for (let i = 0; i < 200 && huts < 9; i++) {
    const x = -430 + (random() - 0.5) * 300;
    const z = -50 + (random() - 0.5) * 280;
    if (field.slope(x, z, 4) > 0.16 || !collision.isClear(x, z, 12) || roads.nearestAnywhere(x, z).distance < 14) continue;
    house(site, x, z, random() * 6.28, { w: 5, d: 4.4, h: 2.6, stilts: 1.2, wall: WALLS[huts % 7], roof: ROOFS[(huts + 4) % 5] });
    huts++;
  }
  for (let i = 0; i < 46; i++) {
    const x = -430 + (random() - 0.5) * 290;
    const z = -50 + (random() - 0.5) * 270;
    if (field.slope(x, z) > 0.2 || !collision.isClear(x, z, 1) || roads.nearestAnywhere(x, z).distance < 8) continue;
    const y = site.ground(x, z);
    site.b.beam([x, y - 0.3, z], [x, y + 3.4, z], 0.04, '#e9d6a8');
    site.b.box(0.7, 1.9, 0.04, ['#ff6b4a', '#ffd45e', '#fff6e4', '#7fd6c2'][i % 4], { x: x + 0.38, y: y + 1.4, z });
  }
  site.finish();
}

function jungleCamp(world) {
  const site = new Site(world, 'jungle');
  const { roads } = world;
  const hut = besideRoad(roads, -385, -440, 13);
  house(site, hut.x, hut.z, hut.turn, { w: 7.5, d: 6, stilts: 1.7, wall: '#8a6a48', roof: '#4c8f42', doorway: 2.6 });
  world.spots.jungle = front(hut, 6.4);
  const second = offset(hut.x, hut.z, hut.turn, 13, -3);
  house(site, second.x, second.z, hut.turn + 0.4, { w: 5.5, d: 5, stilts: 2.1, wall: '#9a7850', roof: '#5a7a3a' });
  const sign = besideRoad(roads, -420, -412, 7.5);
  signBoard(site, sign.x, sign.z, sign.turn, 'The Green Hush', 'speak softly');
  const y = site.ground(hut.x, hut.z) + 4;
  const near = offset(hut.x, hut.z, hut.turn, 3, 4);
  const far = offset(second.x, second.z, hut.turn, -2, 4);
  lanternString(site.b, [near.x, y + 0.6, near.z], [far.x, y + 0.6, far.z], 7, 0.8);
  crates(site, ...Object.values(offset(hut.x, hut.z, hut.turn, -6, 3)).slice(0, 2), 3);
  site.finish(900);
}

function saddleStation(world) {
  const site = new Site(world, 'pass');
  const { roads } = world;
  const lodge = besideRoad(roads, 105, -258, 12);
  house(site, lodge.x, lodge.z, lodge.turn, { w: 9, d: 6.5, wall: '#d8cfe8', roof: '#6a55b8', shop: '#ff6b4a' });
  world.spots.pass = front(lodge);
  const sign = besideRoad(roads, 30, -290, 7.5);
  signBoard(site, sign.x, sign.z, sign.turn, 'Kite Saddle', 'hold on to your hat');
  for (let i = 0; i < 7; i++) {
    const at = besideRoad(roads, 20 + i * 18, -290 + i * 8, i % 2 ? 6.6 : -6.6);
    const y = site.ground(at.x, at.z);
    site.b.beam([at.x, y - 0.4, at.z], [at.x, y + 7, at.z], 0.07, '#e9d6a8');
    for (let k = 0; k < 3; k++) site.b.box(0.06, 0.8, 1.6 - k * 0.3, ['#ff6b4a', '#ffd45e', '#7fd6c2'][(i + k) % 3], { x: at.x, y: y + 6 - k, z: at.z + 0.8 });
    world.collision.keepClear(at.x, at.z, 1.5);
  }
  site.finish();
}

function stiltVillage(world) {
  const site = new Site(world, 'mangroves');
  const { roads, field, collision } = world;
  const shop = besideRoad(roads, 455, -190, -12);
  house(site, shop.x, shop.z, shop.turn, { w: 8, d: 6, stilts: 1.4, wall: '#8fc9bd', roof: '#4f7f86', shop: '#ff9f6b' });
  world.spots.mangroves = front(shop, 6);
  const sign = besideRoad(roads, 420, -192, 7.5);
  signBoard(site, sign.x, sign.z, sign.turn, 'Stiltroot', 'mind the tide');
  const random = seededRandom(8);
  let built = 0;
  for (let i = 0; i < 260 && built < 10; i++) {
    const x = 540 + (random() - 0.5) * 260;
    const z = -205 + (random() - 0.5) * 240;
    const h = field.sample(x, z);
    if (h > 0.6 || h < -2 || !collision.isClear(x, z, 9) || roads.nearestAnywhere(x, z).distance < 13) continue;
    if (Math.hypot(x - 590, z + 190) < 24) continue;
    house(site, x, z, random() * 6.28, { w: 5.5, d: 5, stilts: 2.2 - h, wall: WALLS[built % 7], roof: ROOFS[(built + 3) % 5] });
    world.moorings.push({ x: x + 6, z: z + 3, yaw: random() * 6 });
    built++;
  }
  let best = null;
  for (let a = 0; a < 6.28; a += 0.2) {
    const x = 500 + Math.cos(a) * 40;
    const z = -190 + Math.sin(a) * 40;
    const h = field.sample(x, z);
    if (roads.nearestAnywhere(x, z).distance > 14 && (!best || h < best.h)) best = { x, z, h };
  }
  const start = roads.nearestAnywhere(best.x, best.z).p;
  const len = Math.hypot(best.x - start.x, best.z - start.z);
  const [dx, dz] = [(best.x - start.x) / len, (best.z - start.z) / len];
  pier(site, { x: start.x + dx * 12, z: start.z + dz * 12, turn: Math.atan2(dx, dz) }, { length: len + 4, name: 'Stiltroot landing', height: Math.max(1.2, start.y - 0.3) });
  site.finish();
}

function beachBar(world) {
  const site = new Site(world, 'beach');
  const { roads, field } = world;
  const bar = besideRoad(roads, 300, 306, 14);
  house(site, bar.x, bar.z, bar.turn, { w: 9, d: 6, wall: '#fff6e4', roof: '#d9773f', shop: '#2b8f8a' });
  world.spots.beach = front(bar);
  const sign = besideRoad(roads, 392, 240, 7.5);
  signBoard(site, sign.x, sign.z, sign.turn, 'Long Amber', 'shoes optional');
  for (let i = 0; i < 9; i++) {
    const x = 215 + i * 21;
    const shore = findShore(field, x, 335, 0, 1, 1);
    const y = site.ground(shore.x, shore.z - 6);
    const color = ['#ff6b4a', '#ffd45e', '#2b8f8a'][i % 3];
    if (Math.abs(x - 300) < 26) continue;
    site.b.beam([shore.x, y - 0.4, shore.z - 6], [shore.x + 0.3, y + 2.6, shore.z - 6], 0.05, '#fff6e4');
    site.b.cone(1.8, 0.7, color, { x: shore.x + 0.3, y: y + 2.3, z: shore.z - 6, sides: 8 });
    site.b.box(0.8, 0.2, 2, '#fff6e4', { x: shore.x + 1.5, y: y + 0.2, z: shore.z - 6 });
    site.b.box(0.8, 0.8, 0.12, '#fff6e4', { x: shore.x + 1.5, y: y + 0.3, z: shore.z - 7.1, rx: -0.5 });
  }
  const pad = offset(bar.x, bar.z, bar.turn, -9, 1);
  stall(site, pad.x, pad.z, bar.turn, '#ff6b4a');
  const shore = findShore(field, 232, 330, -0.1, 1);
  pier(site, shore, { length: 38, name: 'Long Amber jetty' });
  for (let i = 0; i < 4; i++) {
    const p = besideRoad(roads, 260 + i * 32, 303, i % 2 ? 5.6 : -5.6);
    lampPost(site, p.x, p.z, p.turn);
  }
  site.finish();
}

/** Every lighthouse the road does not reach gets its own jetty. */
function islandJetties(world) {
  const site = new Site(world, 'jetties');
  for (const l of LIGHTHOUSES) {
    if (l.reach === 'road' || l.reach === 'climb') continue;
    const toward = l.id === 'reedwick' ? [0.9, 0.35] : [-l.x, -l.z];
    const shore = findShore(world.field, l.x, l.z, ...toward);
    pier(site, shore, { length: 30, name: `${l.name} jetty` });
  }
  site.finish(1200);
}

export function buildWaysideStops(world) {
  riceFarm(world);
  jungleCamp(world);
  saddleStation(world);
  stiltVillage(world);
  beachBar(world);
  islandJetties(world);
}
