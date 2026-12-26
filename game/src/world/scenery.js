// Everything that is there whatever you do: weather, light, sea, land, lamps and birds, brought up to date once a frame.
export class Scenery {
  constructor(game) {
    this.game = game;
  }

  update(dt) {
    const { game } = this;
    const { world, camera, weather, day, journey } = game;
    const { closeness } = game;
    game.front.update(game.ui.map.isOpen ? 0 : dt, closeness, weather.flash);
    weather.update(dt, journey.day, journey.hour, closeness, game.front.soak, game.sky, (near) => game.audio.thunder(near));
    day.update(game.moments.skyHour(game.lights.skyHour(game.storm.skyHour(journey.hour))), weather.now.gloom, game.body.position, game.sky);
    world.water.update(camera.position, weather.swell, day.light);
    world.terrain.update(camera.position);
    world.vegetation.update(camera.position);
    world.decals.update(game);
    world.grass.update(game.lights.scene ? camera.position : game.body.position);
    game.landmarks.update(game.time, dt, weather.now.wind);
    game.lighthouses.update(dt, day.night, weather.now.gloom, camera.position);
    game.gulls.update(game.time, day.night, game.front.soak);
    game.moored.update(game.time, camera.position);
    world.fields.update(game.time, camera.position);
    game.fireflies.points.visible = day.night > 0.2;
    for (const f of world.farHidden) f.mesh.visible = f.centre.distanceTo(camera.position) < f.distance;
  }
}
