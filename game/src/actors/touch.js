// What the world feels like to touch: footsteps, landings, bumps and jumps become sound, dust and consequences.

/** What is underfoot: water, wood, road, sand, leaves or grass. */
function surfaceAt(game, { x, y, z }) {
  const ground = game.field.sample(x, z);
  if (y - ground > 0.3) return 'wood';
  if (ground < 0.2) return 'water';
  const near = game.roads.nearest(x, z);
  if (near && near.distance < near.road.halfWidth) return near.road.dirt ? 'sand' : 'road';
  return ground < 3 ? 'sand' : 'grass';
}

export function connectTouch(game) {
  game.player.onStep = (p, speed) => {
    const surface = surfaceAt(game, p);
    game.audio.footstep(speed, surface);
    if (speed > 6 && surface !== 'wood') game.dust.step(p, surface);
  };
  game.player.onLand = (speed) => {
    if (speed < 5) return;
    game.audio.thud(speed * 0.5);
    game.chase.dip = Math.min(0.5, speed * 0.035);
    game.dust.land(game.player.position);
  };
  game.van.onStranded = () => {
    game.travel.putVanOnRoad(game.van.position.x, game.van.position.z);
    game.ui.hud.toast('Wedged tight. A few islanders pushed you back onto the road', 'good');
  };
  game.van.onBump = (force, landing = false) => {
    game.audio.thud(force);
    game.chase.shake = Math.min(1, force * 0.09);
    // Jumping is the job. Only what is hit does harm, and never while the camera is looking elsewhere.
    if (landing || game.moments.active) return;
    game.post.shake(force);
    game.stars.knock(force, landing);
    game.stunts.crash(force);
  };
  game.van.onLeap = () => game.audio.leap();
  game.van.onHop = () => {
    game.audio.leap();
    game.dust.land(game.van.position);
  };
  game.van.effects.onPaper = (x, y, z, drift, kind) => game.celebration.confetti(x, y, z, 2, drift, kind);
}
