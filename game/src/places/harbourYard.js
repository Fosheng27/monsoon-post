// Ironheron Docks: container stacks, warehouses, a breakwater and the boatyard workshop.
import { seededRandom } from '../core/random.js';
import { Site, besideRoad, crates, findShore, house, lampPost, offset, pier, signBoard } from './houseKit.js';

const PAINT = ['#d9483b', '#2b8f8a', '#f0a93c', '#3b6ea5', '#e9e2d0', '#6a55b8'];

function container(site, x, y, z, turn, color) {
  site.b.at(x, y, z, turn, (b) => {
    b.box(2.5, 2.5, 6.2, color, { dark: 0.12 });
    for (let i = 0; i < 9; i++) for (const s of [-1, 1]) b.box(0.08, 2.2, 0.28, color, { x: s * 1.27, y: 0.15, z: i * 0.66 - 2.64, dark: 0.45 });
    b.box(2.56, 0.14, 6.26, '#27343f', { y: -0.02 });
    b.box(1.1, 2.2, 0.06, '#27343f', { x: 0.6, y: 0.15, z: 3.12, dark: -0.4 });
  });
}

export function buildHarbourYard(world) {
  const { roads, collision, field } = world;
  const site = new Site(world, 'harbour');
  const random = seededRandom(31);
  const office = besideRoad(roads, 700, 590, 13);
  house(site, office.x, office.z, office.turn, { w: 10, d: 7, floors: 2, wall: '#a9c7e6', roof: '#27343f', shop: '#ee5a36' });
  world.spots.harbour = { ...offset(office.x, office.z, office.turn, 0, 6), turn: office.turn };
  const yard = besideRoad(roads, 738, 588, -13);
  house(site, yard.x, yard.z, yard.turn, { w: 12, d: 8, h: 4.2, wall: '#e9e2d0', roof: '#d9483b', shop: '#2b8f8a' });
  world.spots.harbourWorkshop = { ...offset(yard.x, yard.z, yard.turn, 0, 6.6), turn: yard.turn };
  const sign = besideRoad(roads, 664, 566, 8);
  signBoard(site, sign.x, sign.z, sign.turn, 'Ironheron Docks', 'mind the crane');

  for (let row = 0; row < 11; row++) {
    for (let col = 0; col < 10; col++) {
      const x = 622 + row * 17 + random() * 2;
      const z = 520 + col * 17;
      if (random() < 0.16 || field.sample(x, z) < 2.6 || !collision.isClear(x, z, 5) || roads.nearestAnywhere(x, z).distance < 12) continue;
      if (Math.hypot(x - 768, z - 668) < 22 || Math.hypot(x - 872, z - 566) < 18) continue;
      const turn = random() < 0.75 ? 0.3 : 1.87;
      const stack = 1 + Math.floor(random() * 3);
      const y = site.ground(x, z);
      for (let k = 0; k < stack; k++) container(site, x + (random() - 0.5) * 0.3, y + k * 2.52, z, turn + (random() - 0.5) * 0.05, PAINT[Math.floor(random() * PAINT.length)]);
      collision.addWall(x, z, 1.35, 3.2, turn, y - 1, y + stack * 2.5 - 0.1);
      collision.addDeck(x, z, 1.35, 3.2, turn, y + stack * 2.52);
      collision.keepClear(x, z, 4.6);
    }
  }
  const quay = findShore(field, 768, 668, 0.75, 0.66);
  const dock = pier(site, quay, { length: 40, width: 5, name: 'Ironheron quay' });
  for (const [side, t] of [[7, 12], [-7, 22]]) {
    const at = dock.at(dock.start + t, side);
    world.moorings.push({ x: at.x, z: at.z, yaw: quay.turn });
  }
  for (let i = 0; i < 6; i++) {
    const p = besideRoad(roads, 690 + i * 26, 590, i % 2 ? 6 : -6);
    lampPost(site, p.x, p.z, p.turn);
  }
  for (const [x, z, s] of [[716, 612, 1], [742, 640, 2], [690, 575, 3]]) if (collision.isClear(x, z, 1) && roads.nearestAnywhere(x, z).distance > 7) crates(site, x, z, s);
  site.finish(1600);
}
