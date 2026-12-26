// One season of the post: opening a new or a saved journey, the passing of days, resting, and keeping the save.
import { DAY_SECONDS } from '../world/dayNight.js';
import { freshJourney, loadJourney, saveJourney } from './journey.js';

export class Season {
  constructor(game) {
    this.game = game;
    this.saveTimer = 20;
    addEventListener('beforeunload', () => this.save());
  }

  begin(journey) {
    const { game } = this;
    game.journey = journey;
    game.waypoint = null;
    game.weather.forced = journey.finished === 'dry' ? 'clear' : null;
    for (const t of game.lighthouses.towers) {
      t.lit = false;
      t.glow = 0;
    }
    journey.lit.forEach((id) => game.lighthouses.light(id, true));
    const spot = game.world.spots.town;
    const dock = game.world.docks[0];
    // A new season opens west of the post office: van ahead, shop on the right, clock tower beyond.
    const kerb = game.roads.nearestAnywhere(spot.x - 17, spot.z).p;
    const east = Math.atan2(kerb.dx, kerb.dz) + (kerb.dx < 0 ? Math.PI : 0);
    // Parked on the far verge, so nothing stands between the courier and the counter.
    game.van.place(kerb.x + Math.cos(east) * 5.2, kerb.z - Math.sin(east) * 5.2, east);
    if (journey.van) game.van.place(...journey.van);
    game.boat.place(...(journey.boat ?? [dock.x, dock.z, dock.yaw]));
    game.mode = 'foot';
    if (journey.player) game.player.place(...journey.player);
    else {
      const back = game.roads.nearestAnywhere(spot.x - 25, spot.z).p;
      game.player.place(back.x, back.z + 0.6, east);
    }
    game.mode = journey.mode ?? 'foot';
    game.chase.snapTo(game.body.position, game.body.yaw);
    game.workshop.fit();
    game.afterBagChange();
    game.navigation.timer = 0;
    game.surprises.reset();
    game.stunts.reset();
    game.gang.reset();
    game.letters.reset();
    game.moments.reset();
    game.rewards.reset();
    game.stamps.reset();
    game.lampRuns.reset();
    game.storm.reset();
    game.stormDriving.reset();
    game.routes.reset();
    game.sides.reset();
    game.front.settle(game.closeness);
    game.roadside.reset();
    game.trials.clear();
    game.world.spirit.refresh(journey);
    game.fame.refresh();
    game.workshop.fit();
  }

  /** teach: false leaves out the first-round lessons. */
  start(continuing, teach = true) {
    const { game } = this;
    const saved = continuing ? loadJourney() : null;
    this.begin(saved ?? freshJourney());
    if (!saved) {
      game.journey.lesson.over = !teach;
      game.firstRound.open();
    }
    game.audio.start();
    game.playing = true;
    // The key that left the title pages must not act in the game as well.
    game.input.pressed.clear();
    game.input.grab();
    game.chase.hold(null);
    game.ui.hud.show(true);
    game.hints.keysFor(game.mode);
  }

  save() {
    const { game } = this;
    if (!game.playing || game.sides.flying) return;
    const spot = (o) => [o.position.x, o.position.z, o.yaw];
    Object.assign(game.journey, { player: [...spot(game.player), game.mode === 'foot' ? game.player.position.y : null], van: spot(game.van), boat: spot(game.boat), mode: game.mode });
    saveJourney(game.journey);
  }

  rest(hour) {
    const { game } = this;
    const { journey } = game;
    const passed = (hour - journey.hour + 24) % 24;
    if (hour <= journey.hour) journey.day++;
    journey.hour = hour;
    for (const parcel of journey.bag) parcel.age += passed * 60;
    game.ui.hud.banner(`Day ${journey.day}`, hour < 12 ? 'Dawn, and the kettle is already on.' : 'The light turns gold. Lamps show best from here on.');
    this.save();
  }

  passTime(dt) {
    const { game } = this;
    const { journey } = game;
    journey.seconds += dt;
    journey.metres += Math.abs(game.body.speed) * dt;
    journey.hour += (dt / DAY_SECONDS) * 24;
    if (journey.hour >= 24) {
      journey.hour -= 24;
      journey.day++;
    }
    this.saveTimer -= dt;
    if (this.saveTimer < 0) {
      this.saveTimer = 20;
      this.save();
    }
  }
}
