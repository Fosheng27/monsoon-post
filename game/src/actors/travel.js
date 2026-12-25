// Getting in, getting out, and getting your vehicles back when you left them on the wrong side of a mountain.
export class Travel {
  constructor(game) {
    this.game = game;
    this.wetTime = 0;
  }

  enter(mode) {
    const { game } = this;
    game.mode = mode;
    game.audio.chime('door');
    game.chase.yaw = game.ride.yaw;
    game.chase.pitch = 0.17;
    game.input.lastLook = -10;
    game.afterBagChange();
  }

  leave() {
    const { game } = this;
    const ride = game.ride;
    const spot = this.exitSpot(ride, game.mode);
    if (!spot) {
      game.ui.hud.toast('Too deep to step out. Find a pier or a beach', 'warn');
      return;
    }
    ride.velocity.multiplyScalar(0.2);
    game.mode = 'foot';
    game.player.place(spot.x, spot.z, ride.yaw, game.collision.groundAt(spot.x, spot.z, ride.position.y + 1.4, 1));
    game.audio.chime('door');
    game.afterBagChange();
  }

  exitSpot(ride, mode) {
    const { collision, field } = this.game;
    const reaches = mode === 'boat' ? [3, 4.5, 6, 8] : [1.9, 2.6, 3.6];
    const angles = mode === 'boat' ? [1.57, -1.57, 0, 0.8, -0.8, 2.4, -2.4, 3.14] : [1.57, -1.57, 3.14, 0];
    for (const reach of reaches) {
      for (const a of angles) {
        const p = { x: ride.position.x + Math.sin(ride.yaw + a) * reach, z: ride.position.z + Math.cos(ride.yaw + a) * reach, y: 0 };
        const floor = collision.groundAt(p.x, p.z, ride.position.y + 1.4, 1);
        if (floor < (mode === 'boat' ? -0.7 : -0.9)) continue;
        p.y = floor;
        const test = { ...p };
        if (collision.resolve(test, 0.4) || Math.abs(field.sample(p.x, p.z) - floor) > 60) continue;
        return p;
      }
    }
    // The card says E works beside a pier, so it does, even with a stretch of water still to jump.
    const dock = mode === 'boat' && this.game.world.docks.find((d) => Math.hypot(d.x - ride.position.x, d.z - ride.position.z) < 17);
    return dock ? { x: dock.standX, z: dock.standZ } : null;
  }

  /** The post office tows the van to the nearest stretch of road. */
  callVan() {
    const { game } = this;
    if (game.mode !== 'foot') return;
    const p = game.player.position;
    const parked = game.roads.nearestAnywhere(game.van.position.x, game.van.position.z).distance < 9;
    if (parked && Math.hypot(game.van.position.x - p.x, game.van.position.z - p.z) < 22) {
      game.ui.hud.toast('The van is right behind you');
      return;
    }
    const near = game.roads.nearestAnywhere(p.x, p.z);
    if (near.distance > 190) {
      game.ui.hud.toast('No road near enough. The van waits where you left it', 'warn');
      return;
    }
    this.putVanOnRoad(p.x, p.z);
    game.audio.chime('horn');
    game.ui.hud.toast('The van has been brought to the nearest road', 'good');
  }

  putVanOnRoad(x, z) {
    const { road, index } = this.game.roads.nearestAnywhere(x, z);
    const at = road.points[Math.min(road.points.length - 2, Math.max(1, index + (index > 3 ? -2 : 2)))];
    // Facing the way the blue line goes, in its own lane.
    const on = this.game.navigation.route?.find((p) => Math.hypot(p.x - at.x, p.z - at.z) > 20 && Math.hypot(p.x - at.x, p.z - at.z) < 60);
    const way = on && (on.x - at.x) * at.dx + (on.z - at.z) * at.dz < 0 ? -1 : 1;
    this.game.van.place(at.x - at.dz * 1.7 * way, at.z + at.dx * 1.7 * way, Math.atan2(at.dx * way, at.dz * way));
  }

  /** One bell, and the courier is aboard: nobody plays this game to walk along a pier. */
  callBoat(dock) {
    const { game } = this;
    game.boat.place(dock.x, dock.z, dock.yaw);
    this.enter('boat');
    // Bow toward wherever the mail is going.
    game.navigation.task = game.navigation.current();
    game.navigation.plan();
    const next = game.navigation.route?.find((p) => Math.hypot(p.x - dock.x, p.z - dock.z) > 25);
    const yaw = next && Math.cos(Math.atan2(next.x - dock.x, next.z - dock.z) - dock.yaw) < 0 ? dock.yaw + Math.PI : dock.yaw;
    game.boat.place(dock.x, dock.z, yaw);
    game.chase.snapTo(game.boat.position, yaw);
    game.navigation.timer = 0;
    game.audio.chime('bell');
    game.ui.hud.toast(`Casting off from ${dock.name}`, 'good');
  }

  /** The pier with a road behind it that the boat is lying at, if any. */
  get mooring() {
    const p = this.game.boat.position;
    return this.game.world.docks.find((d) => d.byRoad && Math.hypot(d.x - p.x, d.z - p.z) < 24) ?? null;
  }

  /** And the van is waiting on the road when the boat comes back. */
  moor() {
    const { game } = this;
    const dock = this.mooring;
    this.putVanOnRoad(dock.headX, dock.headZ);
    game.boat.velocity.set(0, 0, 0);
    this.enter('van');
    game.chase.snapTo(game.van.position, game.van.yaw);
    game.navigation.timer = 0;
  }

  update(dt) {
    const { game } = this;
    if (game.mode === 'van' && game.van.flooded) {
      this.wetTime += dt;
      if (this.wetTime > 1.6) {
        this.wetTime = 0;
        this.putVanOnRoad(game.van.position.x, game.van.position.z);
        game.post.shake(6);
        game.ui.hud.toast('Towed out of the water. The van does not swim', 'warn');
      }
    } else this.wetTime = 0;
  }
}
