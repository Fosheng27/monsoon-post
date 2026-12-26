// The Sluice Run: open the old gate under the Sky Wheel and outrun the flood, down the valley and along the coast to Port Semaya.
import * as THREE from '../../vendor/three.module.min.js';
import { ease } from '../core/mathTools.js';
import { materials, worldUniforms } from '../core/materials.js';
import { MeshBuilder } from '../core/meshBuilder.js';

const START = 14;
const GATE = 8;

export class SluiceRun {
  id = 'sluice';
  title = 'The Sluice Run';
  color = '#7ff0e4';
  /** Seconds for bronze, silver and gold. */
  marks = [105, 82, 70];
  unit = 's';
  rule = 'The terraces are brim full and Port Semaya\'s wells are dry. Turn the wheel, and the water goes there by road. So do you, slightly ahead of it.';
  prize = { id: 'bubbles', text: 'the Bubble Trail for your exhaust' };
  detail = 'By van, under the Sky Wheel';

  constructor(game) {
    this.game = game;
    const road = (id) => game.roads.roads.find((r) => r.id === id).points;
    const valley = road('Valley Trail');
    this.way = [...valley.slice(START), ...road('Amber Road').slice(1), ...road('Coast Road').slice(1, -5)];
    this.spot = { x: valley[START].x, z: valley[START].z };
    this.reach = 17;
    this.lift = 0;
    this.build(valley[GATE]);
  }

  get running() {
    return this.game.storm.active && this.game.storm.kind.side === this;
  }

  /** Two stone piers, a plank gate between them, and all that water behind it. */
  build(p) {
    const { game } = this;
    const [x, z] = [p.x + p.dz * 13.5, p.z - p.dx * 13.5];
    const group = new THREE.Group();
    const floor = game.field.sample(x, z);
    group.position.set(x, floor - 1.2, z);
    group.rotation.y = Math.atan2(-p.dz, p.dx);
    const b = new MeshBuilder();
    for (const s of [-1, 1]) {
      b.box(2.2, 8.4, 3.4, '#b9b0a2', { x: s * 5.6 });
      b.box(2.7, 0.7, 3.9, '#d9d0bd', { x: s * 5.6, y: 8.4 });
      b.box(9, 6.2, 1.6, '#a59c8e', { x: s * 11, z: -0.4 });
      b.beam([s * 4.6, 8.6, 0], [s * 4.6, 13, 0], 0.24, '#7a5538');
      b.ball(0.42, '#ffdf9a', { x: s * 5.6, y: 9.7, glow: 2.2 });
    }
    b.box(11.4, 0.6, 0.8, '#8b5f3c', { y: 12.8 });
    b.torus(1.25, 0.16, '#d8432f', { y: 10.2, z: 1.2, segments: 20 });
    for (let i = 0; i < 4; i++) b.beam([Math.cos(i * 0.785) * -1.2, 10.2 + Math.sin(i * 0.785) * -1.2, 1.2], [Math.cos(i * 0.785) * 1.2, 10.2 + Math.sin(i * 0.785) * 1.2, 1.2], 0.08, '#d8432f');
    for (const q of [-7, 7]) b.beam([q, 9, 1.4], [0, 7.6, 1.5], 0.05, '#fff1d2');
    for (let i = 0; i < 9; i++) b.cone(0.42, 0.9, ['#e4573d', '#ffd45e', '#2b8f8a'][i % 3], { x: (i - 4) * 1.4, y: 8.7 - Math.abs(4 - i) * -0.06 - 0.8, z: 1.5, rx: Math.PI, sides: 3 });
    group.add(b.mesh(materials.solid));
    const gate = new MeshBuilder();
    for (let i = 0; i < 7; i++) gate.box(8.8, 0.96, 0.5, i % 2 ? '#9a6a3e' : '#8b5c34', { y: i });
    for (const s of [-1, 1]) gate.box(0.5, 7.2, 0.7, '#5d6673', { x: s * 2.6 });
    this.gate = gate.mesh(materials.solid);
    const water = new THREE.Mesh(new THREE.PlaneGeometry(8.8, 6.6).translate(0, 3.3, 0), new THREE.ShaderMaterial({
      uniforms: worldUniforms, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform sampler2D uNoise; uniform float uTime; uniform float uNight; varying vec2 vAt; void main() { float n = texture2D(uNoise, vec2(vAt.x * 0.8, vAt.y * 0.22 + uTime * 0.4)).g; vec3 c = mix(vec3(0.03, 0.30, 0.38), vec3(0.90, 0.97, 0.96), smoothstep(0.42, 0.68, n)); gl_FragColor = vec4(c * (1.0 - uNight * 0.6), 1.0); }',
    }));
    water.position.z = -0.5;
    group.add(this.gate, water);
    game.scene.add(group);
    game.collision.addWall(x, z, 15, 1.4, group.rotation.y, floor - 5, floor + 8);
    game.collision.keepClear(x, z, 13);
  }

  begin() {
    this.game.audio.chime('horn');
    this.game.storm.begin(this.way, this.kind);
  }

  /** The race itself is the storm race's, with water instead of weather. */
  get kind() {
    return this.race ??= {
      title: 'The Sluice Run', text: 'The gate is open. Beat the flood to Port Semaya. Hold Shift!', pace: 18.6, height: 12, bolts: 0, tries: 4, mercy: 0.62, dry: true, start: true, flood: true, side: this,
      task: 'The Sluice Run', detail: 'To Port Semaya, ahead of the flood', goal: 'Port Semaya', soaked: 'The flood rolls on without you. The wheel can be turned again.',
    };
  }

  /** Called by the race at the town end. */
  won(clock) {
    this.game.sides.finish(this, clock, `${Math.round(this.way.length * 4 / 100) / 10} km in ${clock.toFixed(1)} s. The wells are full.`);
  }

  update(dt) {
    this.lift += ((this.running ? 1 : 0) - this.lift) * ease(this.running ? 1.4 : 0.6, dt);
    this.gate.position.y = this.lift * 6.4;
  }

  stop() {}
}
