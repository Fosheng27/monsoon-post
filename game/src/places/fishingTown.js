// Port Semaya: crooked lanes of painted houses, a night market, a post office and the first pier.
import { seededRandom } from '../core/random.js';
import { ROOFS, Site, WALLS, besideRoad, crates, findShore, house, lampPost, laundry, lanternString, offset, pier, signBoard, stall } from './houseKit.js';

export function buildFishingTown(world) {
  const { roads, collision, field } = world;
  const site = new Site(world, 'town');
  const random = seededRandom(77);
  const pick = (list) => list[Math.floor(random() * list.length)];
  const centre = { x: -560, z: 285 };

  const post = besideRoad(roads, -592, 268, -12);
  house(site, post.x, post.z, post.turn, { w: 11, d: 7, floors: 2, wall: '#fff1d2', roof: '#ee5a36', shop: '#ee5a36' });
  const sign = offset(post.x, post.z, post.turn, 8.6, 3);
  signBoard(site, sign.x, sign.z, post.turn, 'Monsoon Post', 'Port Semaya Office');
  world.spots.town = { ...offset(post.x, post.z, post.turn, 0, 6), turn: post.turn };
  const garage = besideRoad(roads, -555, 285, 13);
  house(site, garage.x, garage.z, garage.turn, { w: 9, d: 7, wall: '#8fc9bd', roof: '#4f7f86', shop: '#f4b52e' });
  world.spots.townWorkshop = { ...offset(garage.x, garage.z, garage.turn, 0, 6), turn: garage.turn };
  crates(site, ...Object.values(offset(garage.x, garage.z, garage.turn, -6.5, 1)).slice(0, 2), 2);

  for (const road of roads.roads) {
    road.points.forEach((p, i) => {
      const away = Math.hypot(p.x - centre.x, p.z - centre.z);
      if (road.dirt || away > 135) return;
      const turn = Math.atan2(p.dz, -p.dx);
      if (i % 5 === 2) {
        for (const s of [-1, 1]) {
          const reach = 11.5 + random() * 2;
          const x = p.x - p.dz * s * reach;
          const z = p.z + p.dx * s * reach;
          if (!collision.isClear(x, z, 4.6) || roads.nearestAnywhere(x, z).distance < 10 || random() < 0.12) continue;
          const shop = random() < 0.45 ? pick(['#e4573d', '#2b8f8a', '#f4b52e', '#6a55b8']) : null;
          house(site, x, z, s > 0 ? turn : turn + Math.PI, { w: 6 + random() * 2.6, d: 5.4 + random(), floors: random() < 0.38 ? 2 : 1, wall: pick(WALLS), roof: pick(ROOFS), shop });
        }
      }
      if (i % 7 === 4 && Math.hypot(p.x - world.spots.town.x, p.z - world.spots.town.z) > 9) {
        const s = i % 2 ? 1 : -1;
        lampPost(site, p.x - p.dz * s * 5.2, p.z + p.dx * s * 5.2, s > 0 ? turn : turn + Math.PI);
      }
    });
  }
  for (let i = 0; i < 90; i++) {
    const x = centre.x + (random() - 0.5) * 250;
    const z = centre.z + (random() - 0.5) * 220;
    if (field.sample(x, z) < 2 || field.slope(x, z, 4) > 0.3 || !collision.isClear(x, z, 5.4) || roads.nearestAnywhere(x, z).distance < 13) continue;
    if (Math.hypot(x + 520, z - 246) < 16) continue;
    const turn = random() * 6.28;
    house(site, x, z, turn, { w: 5.5 + random() * 2, d: 5 + random(), stilts: random() < 0.4 ? 1.4 : 0.4, wall: pick(WALLS), roof: pick(ROOFS) });
    const yard = offset(x, z, turn, 6.5, 0);
    if (i % 2 && collision.isClear(yard.x, yard.z, 2) && roads.nearestAnywhere(yard.x, yard.z).distance > 7) laundry(site, yard.x, yard.z, turn + Math.PI / 2, i);
  }

  const shore = findShore(field, -560, 300, -0.12, 1);
  const dock = pier(site, shore, { length: 46, width: 4, name: 'Port Semaya pier' });
  const market = offset(shore.x, shore.z, shore.turn, 0, -26);
  for (let i = 0; i < 8; i++) {
    const s = i % 2 ? 1 : -1;
    const at = offset(market.x, market.z, shore.turn, s * 4.4, (i >> 1) * 5 - 6);
    if (collision.isClear(at.x, at.z, 0.5)) stall(site, at.x, at.z, shore.turn - (s * Math.PI) / 2, ['#e4573d', '#2b8f8a', '#f4b52e'][i % 3]);
  }
  for (let i = 0; i < 4; i++) {
    const a = offset(market.x, market.z, shore.turn, -6.5, i * 6 - 8);
    const c = offset(market.x, market.z, shore.turn, 6.5, i * 6 - 5);
    const y = site.ground(market.x, market.z);
    for (const p of [a, c]) site.b.beam([p.x, y - 1, p.z], [p.x, y + 4.4, p.z], 0.06, '#7a5538');
    lanternString(site.b, [a.x, y + 4.3, a.z], [c.x, y + 4.3, c.z], 8, 0.7);
  }
  for (const [side, t] of [[5, 14], [-4.5, 20], [5.5, 27], [-5, 34], [-14, 26], [15, 20]]) {
    const at = dock.at(dock.start + t, side);
    world.moorings.push({ x: at.x, z: at.z, yaw: shore.turn + 0.1 * side });
  }
  crates(site, ...Object.values(dock.at(4, 3.4)).slice(0, 2), 1);
  site.finish();
}
