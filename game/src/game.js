// The game: builds the islands, the people and the quests, and is where each of them finds the others.
import * as THREE from '../vendor/three.module.min.js';
// The systems the game is about.
import { FullMap } from './ui/fullMap.js';
import { StormFront } from './world/stormFront.js';
import { RouteChoice } from './quests/routeChoice.js';
import { GullGang } from './quests/gullGang.js';
import { StormRace } from './quests/stormRace.js';
import { Lightkeeping } from './quests/lightkeeping.js';
import { SideInstances } from './instances/sideInstances.js';
// Who you are and what you drive.
import { Boat } from './actors/boat.js';
import { connectTouch } from './actors/touch.js';
import { Courier } from './actors/courier.js';
import { DustAndSpray } from './actors/dustAndSpray.js';
import { Fireflies, Gulls, IslandTraffic, MooredBoats } from './actors/wildlife.js';
import { Islanders } from './actors/islanders.js';
import { LocalFame } from './actors/localFame.js';
import { Travel } from './actors/travel.js';
import { Van } from './actors/van.js';
import { DISCOVERIES } from './quests/discoveries.js';
import { FirstRound } from './quests/firstRound.js';
import { freshJourney, monsoonCloseness } from './quests/journey.js';
import { GentleHints } from './quests/gentleHints.js';
import { Interactions } from './quests/interactions.js';
import { LampRuns } from './quests/lampRuns.js';
import { LampTrials } from './quests/lampTrials.js';
import { LooseLetters } from './quests/looseLetters.js';
import { Moments } from './quests/moments.js';
import { Navigation } from './quests/navigation.js';
import { PostService } from './quests/postService.js';
import { Rewards } from './quests/rewards.js';
import { RoadStunts } from './quests/roadStunts.js';
import { RoadSurprises } from './quests/roadSurprises.js';
import { Season } from './quests/season.js';
import { StampBook } from './quests/stampBook.js';
import { StarRating } from './quests/starRating.js';
import { StormDriving } from './quests/stormDriving.js';
import { StoryEnding } from './quests/storyEnding.js';
import { Surprises } from './quests/surprises.js';
import { Workshop } from './quests/workshop.js';
import { buildIslandWorld } from './world/islandWorld.js';
import { Celebration } from './world/celebration.js';
import { DayNight } from './world/dayNight.js';
import { Scenery } from './world/scenery.js';
import { Sky } from './world/sky.js';
import { Weather } from './world/weather.js';
import { Album } from './ui/album.js';
import { DialogBox } from './ui/dialogBox.js';
import { Hud } from './ui/hud.js';
import { IntroCards } from './ui/introCards.js';
import { Menus } from './ui/menus.js';
import { paintChart } from './ui/mapPainter.js';
import { RoutePanel } from './ui/routePanel.js';
import { Soundscape } from './audio/soundscape.js';
import { ChaseCamera } from './core/chaseCamera.js';
import { createMaterials } from './core/materials.js';
import { FrameLoop } from './core/frameLoop.js';
import { Input } from './core/input.js';
import { loadSettings } from './core/settings.js';
import { Picture } from './core/picture.js';
import { Shortcuts } from './core/shortcuts.js';

export class Game {
  constructor(canvas, uiRoot) {
    this.THREE = THREE;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(58, 1, 0.3, 6000);
    this.settings = loadSettings();
    this.picture = new Picture(this, canvas);
    this.renderer = this.picture.renderer;
    createMaterials();
    this.buildWorld();
    this.buildActors(canvas);
    this.buildQuests(uiRoot);
    this.time = 0;
    this.playing = false;
    this.picture.setQuality(this.settings.quality);
    this.input.onFreed = () => this.mouseFreed();
    this.season.begin(freshJourney());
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
    this.ui.hud.root.classList.toggle('few', this.settings.panels === 'few');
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
    this.season = new Season(this);
    this.shortcuts = new Shortcuts(this);
    this.scenery = new Scenery(this);
    this.loop = new FrameLoop(this);
    connectTouch(this);
  }

  frame(seconds) {
    this.loop.frame(seconds);
  }

  advance(dt) {
    this.loop.advance(dt);
  }

  start(continuing, teach = true) {
    this.season.start(continuing, teach);
  }

  save() {
    this.season.save();
  }

  afterBagChange() {
    const count = this.journey.bag.filter((b) => !b.stolen).length;
    this.van.showParcels(count);
    this.player.parcel.visible = count > 0 && this.mode === 'foot';
    if (this.navigation) this.navigation.timer = 0;
  }

  get ride() {
    return this.mode === 'van' ? this.van : this.boat;
  }

  /** Whatever the player is right now: the courier, the van or the boat. */
  get body() {
    return this.mode === 'foot' ? this.player : this.ride;
  }

  /** 0 on the first morning, 1 when the monsoon makes landfall. */
  get closeness() {
    return monsoonCloseness(this.journey);
  }

  /** Esc with the mouse held never arrives as a key: the freed mouse is the only sign of it. */
  mouseFreed() {
    if (this.playing && this.trials.active) this.trials.leave();
    else if (this.playing && !this.busy && performance.now() > this.trials.leftAt + 500) this.ui.menus.togglePause(true);
  }

  /** True while a panel or a scene has the player's attention. */
  get busy() {
    return this.moments.busy || this.trials.active || this.ui.album.isOpen || this.ui.dialog.isOpen || this.ui.routes.isOpen || this.ui.map.isOpen || this.ui.menus.isPaused || !!this.lights.scene || this.surprises.lookouts.looking;
  }
}
