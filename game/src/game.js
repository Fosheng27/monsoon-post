// The game itself: owns every system, advances them in order each frame, and answers when they need each other.
import * as THREE from '../vendor/three.module.min.js';
import { Boat } from './actors/boat.js';
import { Courier } from './actors/courier.js';
import { DustAndSpray } from './actors/dustAndSpray.js';
import { Islanders } from './actors/islanders.js';
import { LocalFame } from './actors/localFame.js';
import { Travel } from './actors/travel.js';
import { Van } from './actors/van.js';
import { Fireflies, Gulls, IslandTraffic, MooredBoats } from './actors/wildlife.js';
import { Soundscape } from './audio/soundscape.js';
import { ChaseCamera } from './core/chaseCamera.js';
import { Input } from './core/input.js';
import { createMaterials, worldUniforms } from './core/materials.js';
import { DISCOVERIES } from './quests/discoveries.js';
import { FirstRound } from './quests/firstRound.js';
import { GullGang } from './quests/gullGang.js';
import { GentleHints } from './quests/gentleHints.js';
import { Interactions } from './quests/interactions.js';
import { freshJourney, loadJourney, monsoonCloseness, saveJourney } from './quests/journey.js';
import { LampRuns } from './quests/lampRuns.js';
import { Lightkeeping } from './quests/lightkeeping.js';
import { Moments } from './quests/moments.js';
import { Navigation } from './quests/navigation.js';
import { nextStep } from './quests/nextStep.js';
import { PostService } from './quests/postService.js';
import { LooseLetters } from './quests/looseLetters.js';
import { LampTrials } from './quests/lampTrials.js';
import { RoadSurprises } from './quests/roadSurprises.js';
import { RouteChoice } from './quests/routeChoice.js';
import { RoutePanel } from './ui/routePanel.js';
import { SideInstances } from './instances/sideInstances.js';
import { StormDriving } from './quests/stormDriving.js';
import { StormRace } from './quests/stormRace.js';
import { Rewards } from './quests/rewards.js';
import { RoadStunts } from './quests/roadStunts.js';
import { StampBook } from './quests/stampBook.js';
import { StarRating } from './quests/starRating.js';
import { Surprises } from './quests/surprises.js';
import { StoryEnding } from './quests/storyEnding.js';
import { Workshop } from './quests/workshop.js';
import { Album } from './ui/album.js';
import { DialogBox } from './ui/dialogBox.js';
import { FullMap } from './ui/fullMap.js';
import { Hud } from './ui/hud.js';
import { fitInterface } from './ui/interfaceScale.js';
import { IntroCards } from './ui/introCards.js';
import { paintChart } from './ui/mapPainter.js';
import { Menus } from './ui/menus.js';
import { Celebration } from './world/celebration.js';
import { DAY_SECONDS, DayNight } from './world/dayNight.js';
import { buildIslandWorld } from './world/islandWorld.js';
import { regionAt } from './world/regions.js';
import { Sky } from './world/sky.js';
import { StormFront } from './world/stormFront.js';
import { Weather } from './world/weather.js';

const QUALITY = { low: { pixels: 0.75, shadow: 1024, grass: 9000 }, medium: { pixels: 1, shadow: 2048, grass: 11500 }, high: { pixels: 1.5, shadow: 2048, grass: 26000 } };
/** What the game gives up, a step at a time, when a machine cannot hold 60 frames. */
const LIGHTER = [
  { pixels: 1, grass: 1, trees: 1 },
  { pixels: 0.9, grass: 0.65, trees: 0.8 },
  { pixels: 0.8, grass: 0.4, trees: 0.6 },
  { pixels: 0.7, grass: 0.25, trees: 0.45 },
];
const HINTS = {
  foot: '<kbd>W A S D</kbd> walk &nbsp; <kbd>Shift</kbd> run &nbsp; <kbd>Space</kbd> jump &nbsp; <kbd>E</kbd> act &nbsp; <kbd>M</kbd> chart',
  van: '<kbd>W</kbd> <kbd>S</kbd> go and brake &nbsp; <kbd>A</kbd> <kbd>D</kbd> steer &nbsp; <kbd>Shift</kbd> boost &nbsp; <kbd>Space</kbd> drift &nbsp; <kbd>H</kbd> horn',
  boat: '<kbd>W</kbd> <kbd>S</kbd> throttle &nbsp; <kbd>A</kbd> <kbd>D</kbd> steer &nbsp; <kbd>Shift</kbd> boost &nbsp; Come in slowly to land',
};

export class Game {
  constructor(canvas, uiRoot) {
    this.THREE = THREE;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, 1, 0.3, 6000);
    this.settings = this.loadSettings();
    createMaterials();
    this.buildWorld();
    this.buildActors(canvas);
    this.buildQuests(uiRoot);
    this.time = 0;
    this.playing = false;
    this.pace = { average: 1 / 60, fastest: 1, wait: 4, before: 0, step: 0, settled: false };
    this.saveTimer = 20;
    this.changeSetting('quality', this.settings.quality);
    addEventListener('resize', () => this.resize());
    addEventListener('beforeunload', () => this.playing && this.save());
    this.input.onFreed = () => this.playing && !this.busy && this.ui.menus.togglePause(true);
    this.beginJourney(freshJourney());
  }

  buildWorld() {
    this.world = buildIslandWorld(this.scene);
    const { field, roads, collision, lighthouses, landmarks, discoveries } = this.world;
    Object.assign(this, { field, roads, collision, lighthouses, landmarks, discoveries });
    this.discoveryList = DISCOVERIES;
    this.sky = new Sky();
    this.scene.add(this.sky.mesh);
    this.day = new DayNight(this.scene);
    // What the mirror shows in a storm: sky, road and light, and the wave.
    for (const o of [this.sky.mesh, this.day.sun, this.day.shade]) o.layers.enable(1);
    this.world.roadMeshes.traverse((o) => o.layers.enable(1));
    this.weather = new Weather(this.scene);
    this.front = new StormFront(this);
  }

  buildActors(canvas) {
    const { scene, collision, world } = this;
    this.input = new Input(canvas);
    this.player = new Courier(scene, collision, world.water);
    this.van = new Van(scene, collision, world.water);
    this.boat = new Boat(scene, collision, world.water);
    this.chase = new ChaseCamera(this.camera, collision, world.water);
    this.moored = new MooredBoats(world, world.water);
    this.islanders = new Islanders(world);
    this.islanders.settleFields(world.fields.farmers);
    this.gulls = new Gulls(scene);
    this.fireflies = new Fireflies(scene, this.field);
    this.traffic = new IslandTraffic(world);
    this.dust = new DustAndSpray(scene);
    this.celebration = new Celebration(scene);
    this.mode = 'foot';
  }

  buildQuests(uiRoot) {
    this.journey = freshJourney();
    this.audio = new Soundscape();
    this.audio.setVolume(this.settings.volume);
    this.audio.setMusic(this.settings.music);
    const chart = paintChart(this.field, this.world.paint, this.roads);
    this.ui = { hud: new Hud(uiRoot, chart), dialog: new DialogBox(uiRoot, this), map: new FullMap(uiRoot, chart, this), menus: new Menus(uiRoot, this), album: new Album(uiRoot, this), intro: new IntroCards(uiRoot), routes: new RoutePanel(uiRoot, this, chart) };
    this.uiRoot = uiRoot;
    this.moments = new Moments(this, uiRoot);
    this.trials = new LampTrials(this, uiRoot);
    this.rewards = new Rewards(this);
    this.stamps = new StampBook(this);
    this.fame = new LocalFame(this);
    this.lampRuns = new LampRuns(this);
    this.storm = new StormRace(this);
    this.stormDriving = new StormDriving(this);
    this.sides = new SideInstances(this);
    this.roadside = new RoadSurprises(this);
    this.post = new PostService(this);
    this.lights = new Lightkeeping(this);
    this.workshop = new Workshop(this);
    this.ending = new StoryEnding(this);
    this.travel = new Travel(this);
    this.navigation = new Navigation(this);
    this.routes = new RouteChoice(this);
    this.stars = new StarRating(this);
    this.stunts = new RoadStunts(this);
    this.gang = new GullGang(this);
    this.letters = new LooseLetters(this);
    this.surprises = new Surprises(this);
    this.interactions = new Interactions(this);
    this.firstRound = new FirstRound(this);
    this.hints = new GentleHints(this);
    this.step = { id: '', text: '' };
    this.player.onStep = (p, speed) => {
      const surface = this.surfaceAt(p);
      this.audio.footstep(speed, surface);
      if (speed > 6 && surface !== 'wood') this.dust.step(p, surface);
    };
    this.player.onLand = (speed) => {
      if (speed < 5) return;
      this.audio.thud(speed * 0.5);
      this.chase.dip = Math.min(0.5, speed * 0.035);
      this.dust.land(this.player.position);
    };
    this.van.onStranded = () => {
      this.travel.putVanOnRoad(this.van.position.x, this.van.position.z);
      this.ui.hud.toast('Wedged tight. A few islanders pushed you back onto the road', 'good');
    };
    this.van.onBump = (force, landing = false) => {
      this.audio.thud(force);
      this.chase.shake = Math.min(1, force * 0.09);
      // Jumping is the job. Only what is hit does harm, and never while the camera is looking elsewhere.
      if (landing || this.moments.active) return;
      this.post.shake(force);
      this.stars.knock(force, landing);
      this.stunts.crash(force);
    };
    this.van.onLeap = () => this.audio.leap();
    this.van.onHop = () => {
      this.audio.leap();
      this.dust.land(this.van.position);
    };
    this.van.effects.onPaper = (x, y, z, drift, kind) => this.celebration.confetti(x, y, z, 2, drift, kind);
  }

  get ride() {
    return this.mode === 'van' ? this.van : this.boat;
  }

  /** Whatever the player is right now: the courier, the van or the boat. */
  get body() {
    return this.mode === 'foot' ? this.player : this.ride;
  }

  /** What is underfoot: water, wood, road, sand, leaves or grass. */
  surfaceAt({ x, y, z }) {
    const ground = this.field.sample(x, z);
    if (y - ground > 0.3) return 'wood';
    if (ground < 0.2) return 'water';
    const near = this.roads.nearest(x, z);
    if (near && near.distance < near.road.halfWidth) return near.road.dirt ? 'sand' : 'road';
    return ground < 3 ? 'sand' : 'grass';
  }

  /** True while a panel or a scene has the player's attention. */
  /** 0 on the first morning, 1 when the monsoon makes landfall. */
  get closeness() {
    return monsoonCloseness(this.journey);
  }

  get busy() {
    return this.moments.busy || this.trials.active || this.ui.album.isOpen || this.ui.dialog.isOpen || this.ui.routes.isOpen || this.ui.map.isOpen || this.ui.menus.isPaused || !!this.lights.scene || this.surprises.lookouts.looking;
  }

  // ---- journeys and saving ----

  beginJourney(journey) {
    this.journey = journey;
    this.waypoint = null;
    this.weather.forced = journey.finished === 'dry' ? 'clear' : null;
    for (const t of this.lighthouses.towers) {
      t.lit = false;
      t.glow = 0;
    }
    journey.lit.forEach((id) => this.lighthouses.light(id, true));
    const spot = this.world.spots.town;
    const dock = this.world.docks[0];
    // A new season opens west of the post office: van ahead, shop on the right, clock tower beyond.
    const kerb = this.roads.nearestAnywhere(spot.x - 17, spot.z).p;
    const east = Math.atan2(kerb.dx, kerb.dz) + (kerb.dx < 0 ? Math.PI : 0);
    // Parked on the far verge, so nothing stands between the courier and the counter.
    this.van.place(kerb.x + Math.cos(east) * 5.2, kerb.z - Math.sin(east) * 5.2, east);
    if (journey.van) this.van.place(...journey.van);
    this.boat.place(...(journey.boat ?? [dock.x, dock.z, dock.yaw]));
    this.mode = 'foot';
    if (journey.player) this.player.place(...journey.player);
    else {
      const back = this.roads.nearestAnywhere(spot.x - 25, spot.z).p;
      this.player.place(back.x, back.z + 0.6, east);
    }
    this.mode = journey.mode ?? 'foot';
    this.chase.snapTo(this.body.position, this.body.yaw);
    this.applyUpgrades();
    this.afterBagChange();
    this.navigation.timer = 0;
    this.surprises.reset();
    this.stunts.reset();
    this.gang.reset();
    this.letters.reset();
    this.moments.reset();
    this.rewards.reset();
    this.stamps.reset();
    this.lampRuns.reset();
    this.storm.reset();
    this.stormDriving.reset();
    this.routes.reset();
    this.sides.reset();
    this.front.settle(this.closeness);
    this.roadside.reset();
    this.trials.clear();
    this.world.spirit.refresh(journey);
    this.fame.refresh();
    this.applyUpgrades();
  }

  /** teach: false leaves out the first-round lessons. */
  start(continuing, teach = true) {
    const saved = continuing ? loadJourney() : null;
    this.beginJourney(saved ?? freshJourney());
    if (!saved) {
      this.journey.lesson.over = !teach;
      this.firstRound.open();
    }
    this.audio.start();
    this.playing = true;
    // The key that left the title pages must not act in the game as well.
    this.input.pressed.clear();
    this.input.grab();
    this.chase.hold(null);
    this.ui.hud.show(true);
    this.hintFor(this.mode);
  }

  save() {
    if (!this.playing || this.sides.flying) return;
    const spot = (o) => [o.position.x, o.position.z, o.yaw];
    Object.assign(this.journey, { player: [...spot(this.player), this.mode === 'foot' ? this.player.position.y : null], van: spot(this.van), boat: spot(this.boat), mode: this.mode });
    saveJourney(this.journey);
  }

  applyUpgrades() {
    const has = (id) => this.journey.owned.includes(id);
    this.enginePower = has('engine') ? 1.24 : 1;
    this.van.offroadGrip = has('tyres') ? 1 : 0;
    this.boat.power = has('propeller') ? 1.33 : 1;
    this.player.speedBoost = has('boots') ? 1.25 : 1;
    this.player.canGlide = has('kite');
    this.van.canFloat = !!this.rewards?.has('umbrella');
  }

  afterBagChange() {
    const count = this.journey.bag.filter((b) => !b.stolen).length;
    this.van.showParcels(count);
    this.player.parcel.visible = count > 0 && this.mode === 'foot';
    if (this.navigation) this.navigation.timer = 0;
  }

  // ---- things the world can do to time and place ----

  rest(hour) {
    const { journey } = this;
    const passed = (hour - journey.hour + 24) % 24;
    if (hour <= journey.hour) journey.day++;
    journey.hour = hour;
    for (const parcel of journey.bag) parcel.age += passed * 60;
    this.ui.hud.banner(`Day ${journey.day}`, hour < 12 ? 'Dawn, and the kettle is already on.' : 'The light turns gold. Lamps show best from here on.');
    this.save();
  }

  lampPost(from) {
    const others = this.lighthouses.towers.filter((t) => t.lit && t.spec.id !== from.id);
    const choices = this.trials.replays(from).concat(others.map((t) => ({ label: t.spec.name, pick: () => this.player.place(t.door.x, t.door.z, t.facing) })));
    choices.push({ label: 'Stay here', pick: () => {} });
    this.ui.dialog.open({ speaker: from.name, role: 'Lamp line', text: others.length ? 'Keepers used to send letters along the beams. A courier is only a heavy letter.' : 'Light another lamp, and you can travel between them.', choices });
  }

  setWaypoint(at) {
    this.waypoint = at;
    this.journey.tracked = at ? 'waypoint' : null;
    this.navigation.timer = 0;
  }

  hintFor(mode) {
    if (this.hinted && this.hinted !== mode) this.ui.hud.find('.hint').classList.remove('on');
    this.hinted = mode;
    if (this.journey.learned.includes(mode)) return;
    this.journey.learned.push(mode);
    this.ui.hud.hint(HINTS[mode]);
  }

  // ---- settings and picture ----

  loadSettings() {
    const defaults = { volume: 0.7, music: 0.55, mouse: 1, quality: 'medium' };
    try {
      return { ...defaults, ...JSON.parse(localStorage.getItem('monsoon-post-settings')) };
    } catch {
      return defaults;
    }
  }

  changeSetting(name, value) {
    this.settings[name] = value;
    if (name === 'volume') this.audio.setVolume(value);
    if (name === 'music') this.audio.setMusic(value);
    if (name === 'mouse') this.chase.sensitivity = value;
    if (name === 'quality') {
      const q = QUALITY[value];
      this.day.sun.shadow.mapSize.set(q.shadow, q.shadow);
      this.day.sun.shadow.map?.dispose();
      this.day.sun.shadow.map = null;
      this.pace.settled = false;
      this.lighten(0);
    }
    try {
      localStorage.setItem('monsoon-post-settings', JSON.stringify(this.settings));
    } catch { /* private windows simply forget settings */ }
  }

  resize() {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, QUALITY[this.settings.quality].pixels) * LIGHTER[this.pace.step].pixels);
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    fitInterface(this.uiRoot);
  }

  lighten(step) {
    this.pace.step = step;
    this.world.grass.mesh.geometry.instanceCount = Math.round(QUALITY[this.settings.quality].grass * LIGHTER[step].grass);
    this.world.vegetation.detail = LIGHTER[step].trees;
    this.resize();
  }

  /** Trade a little sharpness for a steady 60 frames when the machine struggles. */
  watchFrameRate(rawDt) {
    const { pace } = this;
    if (rawDt > 0.25 || document.hidden) return;
    pace.average += (rawDt - pace.average) * 0.02;
    pace.fastest = Math.min(pace.fastest, rawDt);
    pace.wait -= rawDt;
    if (pace.wait > 0) return;
    pace.wait = 1.6;
    // A screen that only refreshes 50 times a second gains nothing from a softer picture: put it back.
    if (pace.step === 2 && !pace.settled && pace.fastest > 0.0185 && pace.average > pace.before * 0.95) {
      pace.settled = true;
      this.lighten(0);
    }
    if (pace.average < 0.0177 || pace.settled || pace.step === LIGHTER.length - 1) return;
    if (pace.step === 0) pace.before = pace.average;
    this.lighten(pace.step + 1);
  }

  // ---- one frame ----

  frame(rawDt) {
    const dt = Math.min(rawDt, 0.05);
    this.time += dt;
    worldUniforms.uTime.value += dt;
    this.watchFrameRate(rawDt);
    if (this.playing) this.readShortcuts();
    if (!this.ui.menus.isPaused) {
      this.moments.update(dt);
      this.advance(dt * this.moments.pace);
    }
    this.input.endFrame();
    // On a struggling machine the shadows are redrawn every other frame.
    const { shadowMap } = this.renderer;
    shadowMap.autoUpdate = this.pace.step < 2;
    this.oddFrame = !this.oddFrame;
    if (this.oddFrame) shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
    const mirror = this.storm.phase === 'run' && !this.moments.active && !this.ui.menus.isPaused && this.ui.hud.mirrorFrame();
    if (mirror) this.storm.drawMirror(this.renderer, this.scene, mirror);
  }

  readShortcuts() {
    const { input, ui } = this;
    if (this.moments.busy || this.trials.active) return;
    if (ui.album.isOpen) {
      if (input.hit('Escape')) ui.album.close();
      else if (input.hit('KeyG')) ui.album.toggle('garage');
      else if (input.hit('KeyB')) ui.album.toggle('book');
      return;
    }
    if (input.hit('KeyM') && !ui.dialog.isOpen && !ui.menus.isPaused && !this.lights.scene && !this.surprises.lookouts.looking) ui.map.toggle();
    else if (input.hit('Escape')) {
      if (ui.map.isOpen) ui.map.toggle(false);
      else if (!ui.dialog.isOpen && !this.lights.scene && !this.surprises.lookouts.looking) ui.menus.togglePause();
    }
    if (this.busy) return;
    if (input.hit('Tab')) this.navigation.cycle();
    if (input.hit('KeyT')) this.hints.show();
    if (input.hit('KeyV') && !this.sides.flying) this.travel.callVan();
    if (input.hit('KeyH') && this.mode !== 'foot') {
      this.audio.horn(this.mode === 'van' ? this.journey.wear.horn : 'classic');
      this.surprises.honk();
    }
    if (input.hit('KeyG')) this.ui.album.toggle('garage');
    if (input.hit('KeyB')) this.ui.album.toggle('book');
    if (input.hit('KeyF')) this.hop();
  }

  /** The spring under the van. */
  hop() {
    if (this.mode !== 'van' || !this.rewards.has('runner') || this.time < (this.hopAgain ?? 0) || !this.van.hop()) return;
    this.hopAgain = this.time + 1.4;
    this.van.hopped = true;
    this.audio.leap();
    this.dust.land(this.van.position);
  }

  advance(dt) {
    const { journey, player, van, boat } = this;
    const control = this.playing && !this.busy ? this.input : null;
    const stopped = this.ui.map.isOpen;
    const step = stopped ? 0 : dt;
    if (this.playing && !this.moments.busy && !this.ui.album.isOpen) this.passTime(step);
    if (step > 0) {
      this.van.weatherSlick = this.weather.wet * (this.front.covers(van.position) ? 1.5 : 1);
      van.power = this.enginePower * (1 - (this.post.load ?? 0) * 0.13);
      van.update(step, this.mode === 'van' ? this.moments.driver(control) : null, this.day.night);
      boat.update(step, this.mode === 'boat' ? control : null);
      player.inHands = this.nearCounter(9);
      if (this.mode === 'foot' && this.sides.flying) player.airTime = 1;
      else if (this.mode === 'foot') player.update(step, control, this.chase.yaw, this.time);
      else player.sitIn(this.ride, this.ride.seat, step, this.time);
      if (player.showOff) player.standAt(player.showOff, this.standFacing(player.showOff), step, this.time);
      this.trials.update(step);
      this.traffic.update(step, van, this.body.position, this.gang.active ? this.gang.crew : []);
      this.islanders.update(step, this.time, this.body.position, van);
      this.travel.update(step);
      this.dust.update(step, this);
    }
    this.lights.update(dt);
    this.celebration.update(step, this.weather.now.wind, this.camera.position);
    if (this.playing) {
      if (control) this.interactions.update(control);
      if (!this.moments.busy) this.post.update(step);
      this.post.frameTalk();
      if (step > 0 && !this.busy) {
        this.stunts.update(step, control);
        this.gang.update(step);
        this.stars.update(step);
        this.lampRuns.update(step);
      }
      if (step > 0 && (!this.busy || this.moments.busy)) this.storm.update(step);
      if (step > 0 && !this.busy) {
        this.stormDriving.update(step);
        this.sides.update(step);
      }
      if (step > 0 && !this.busy) {
        this.stamps.update(step);
        this.roadside.update(step);
      }
      this.rewards.update(step);
      this.fame.update(step);
      if (this.ui.album.isOpen) this.ui.album.update();
      if (step > 0) this.surprises.update(step);
      this.discoveries.update(this);
      this.navigation.update(dt);
      this.routes.update();
      this.firstRound.update();
      this.step = (this.sides.flying ? this.sides.spout.step : this.storm.active ? this.storm.step : this.gang.active ? this.gang.step : this.lampRuns.run ? { id: 'run', text: 'Race through the lantern gates! Hold [Shift] to boost' } : this.firstRound.instruction ?? this.roadside.step) ?? nextStep(this);
      if (control) this.hints.update(dt);
      this.ui.hud.update(dt, this);
      this.hintFor(this.mode);
      this.greetRegion();
    } else this.navigation.guide.hide();
    this.letters.update(step, this.playing && this.mode !== 'foot' && step > 0);
    this.van.effects.update(step, this.playing && this.mode === 'van');
    this.chase.boost += ((this.ride.boosting && this.mode !== 'foot' ? 1 : 0) - this.chase.boost) * Math.min(1, dt * 5);
    this.world.floats.update(this, this.time);
    const mode = this.mode === 'foot' && player.state === 'glide' ? 'glide' : this.storm.active && this.mode === 'van' ? 'storm' : this.mode;
    this.chase.update(dt, control, { mode, position: this.body.position, heading: this.body.yaw, speed: this.body.speed, van: this.mode === 'van' ? null : van.position });
    this.player.model.root.visible = this.mode !== 'foot' || !this.chase.crowded;
    this.showWorld(dt, journey);
    this.audio.update(dt, this);
  }

  /** In a moment of glory the courier faces whoever is looking. */
  standFacing({ x, z }) {
    return Math.atan2(this.camera.position.x - x, this.camera.position.z - z);
  }

  passTime(dt) {
    const { journey } = this;
    journey.seconds += dt;
    journey.metres += Math.abs(this.body.speed) * dt;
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

  nearCounter(reach) {
    const p = this.player.position;
    return Object.values(this.world.spots).some((s) => Math.hypot(s.x - p.x, s.z - p.z) < reach);
  }

  greetRegion() {
    const { x, z } = this.body.position;
    const region = regionAt(x, z);
    if (!region || region.id === this.lastRegion) return;
    if (this.lastRegion && !this.busy && !this.storm.active) this.ui.hud.banner(region.name, region.kind);
    this.lastRegion = region.id;
  }

  showWorld(dt, journey) {
    const { world, camera, weather, day } = this;
    const closeness = monsoonCloseness(journey);
    this.front.update(this.ui.map.isOpen ? 0 : dt, closeness, weather.flash);
    weather.update(dt, journey.day, journey.hour, closeness, this.front.soak, this.sky, (near) => this.audio.thunder(near));
    day.update(this.moments.skyHour(this.lights.skyHour(this.storm.skyHour(journey.hour))), weather.now.gloom, this.body.position, this.sky);
    world.water.update(camera.position, weather.swell, day.light);
    world.terrain.update(camera.position);
    world.vegetation.update(camera.position);
    world.decals.update(this);
    world.grass.update(this.lights.scene ? camera.position : this.body.position);
    this.landmarks.update(this.time, dt, weather.now.wind);
    this.lighthouses.update(dt, day.night, weather.now.gloom, camera.position);
    this.gulls.update(this.time, day.night, this.front.soak);
    this.moored.update(this.time, camera.position);
    world.fields.update(this.time, camera.position);
    this.fireflies.points.visible = day.night > 0.2;
    for (const f of world.farHidden) f.mesh.visible = f.centre.distanceTo(camera.position) < f.distance;
  }
}
