// A bent arrow on a post where each shortcut leaves the road: no name, no distance, just a dare.
import { materials } from '../core/materials.js';
import { MeshBuilder } from '../core/meshBuilder.js';

function drawSign(b, y) {
  b.beam([0, y - 0.5, 0], [0, y + 2.5, 0], 0.08, '#7a5538');
  b.box(1.7, 0.75, 0.07, '#ffd45e', { y: y + 1.75, z: 0.06, rz: 0.05, dark: 0 });
  b.box(0.8, 0.17, 0.03, '#1d2f45', { x: -0.2, y: y + 2.04, z: 0.11, rz: 0.05, dark: 0 });
  b.cone(0.3, 0.5, '#1d2f45', { x: 0.22, y: y + 2.13, z: 0.11, rz: -Math.PI / 2 + 0.05, sz: 0.12, sides: 3, dark: 0 });
}

export function buildShortcutSigns(world) {
  const b = new MeshBuilder();
  for (const { points } of world.roads.roads.filter((r) => r.cut)) {
    for (const [i, way] of [[3, 1], [points.length - 4, -1]]) {
      const p = points[i];
      const [dx, dz] = [p.dx * way, p.dz * way];
      for (const side of [-1, 1]) {
        const [x, z] = [p.x - dz * side * 4.1, p.z + dx * side * 4.1];
        b.at(x, 0, z, Math.atan2(-dx, -dz) + (side > 0 ? Math.PI : 0), () => drawSign(b, world.field.sample(x, z)));
        world.collision.addPost(x, z, 0.12, -50, 500);
      }
      world.collision.keepClear(p.x, p.z, 7);
    }
  }
  world.scene.add(b.mesh(materials.solid));
}
