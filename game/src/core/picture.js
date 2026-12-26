// The picture on screen: renderer, size and quality, and what is given up when a machine cannot hold 60 frames.
import * as THREE from '../../vendor/three.module.min.js';
import { fitInterface } from '../ui/interfaceScale.js';

const QUALITY = { low: { pixels: 0.75, shadow: 1024, grass: 9000 }, medium: { pixels: 1, shadow: 2048, grass: 11500 }, high: { pixels: 1.5, shadow: 2048, grass: 26000 } };
/** What the game gives up, a step at a time, when a machine cannot hold 60 frames. */
const LIGHTER = [
  { pixels: 1, grass: 1, trees: 1 },
  { pixels: 0.9, grass: 0.65, trees: 0.8 },
  { pixels: 0.8, grass: 0.4, trees: 0.6 },
  { pixels: 0.7, grass: 0.25, trees: 0.45 },
];

export class Picture {
  constructor(game, canvas) {
    this.game = game;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.pace = { average: 1 / 60, fastest: 1, wait: 4, before: 0, step: 0, settled: false };
    addEventListener('resize', () => this.resize());
  }

  setQuality(value) {
    const { shadow } = this.game.day.sun;
    shadow.mapSize.set(QUALITY[value].shadow, QUALITY[value].shadow);
    shadow.map?.dispose();
    shadow.map = null;
    this.pace.settled = false;
    this.lighten(0);
  }

  resize() {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, QUALITY[this.game.settings.quality].pixels) * LIGHTER[this.pace.step].pixels);
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.game.camera.aspect = innerWidth / innerHeight;
    this.game.camera.updateProjectionMatrix();
    fitInterface(this.game.uiRoot);
  }

  lighten(step) {
    this.pace.step = step;
    this.game.world.grass.mesh.geometry.instanceCount = Math.round(QUALITY[this.game.settings.quality].grass * LIGHTER[step].grass);
    this.game.world.vegetation.detail = LIGHTER[step].trees;
    this.resize();
  }

  /** Trade a little sharpness for a steady 60 frames when the machine struggles. */
  watch(rawDt) {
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

  draw() {
    const { game, renderer } = this;
    // On a struggling machine the shadows are redrawn every other frame.
    renderer.shadowMap.autoUpdate = this.pace.step < 2;
    this.oddFrame = !this.oddFrame;
    if (this.oddFrame) renderer.shadowMap.needsUpdate = true;
    renderer.render(game.scene, game.camera);
    const mirror = game.storm.phase === 'run' && !game.moments.active && !game.ui.menus.isPaused && game.ui.hud.mirrorFrame();
    if (mirror) game.storm.drawMirror(renderer, game.scene, mirror);
  }
}
