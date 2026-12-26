// Joy made visible: paper confetti, lanterns let go into the sky, and the wave of light from a woken lamp.
import * as THREE from '../../vendor/three.module.min.js';
import { TAU, clamp } from '../core/mathTools.js';
import { glowTexture, worldUniforms } from '../core/materials.js';

const PAPERS = 150;
const LANTERNS = 70;
const COLORS = ['#ffd45e', '#e4573d', '#7fd6c2', '#fff6e4', '#ff9fb0', '#6fa8dc'].map((c) => new THREE.Color(c));
const LETTERS = ['#fff6e4', '#fffdf6', '#f3d9b0'].map((c) => new THREE.Color(c));
const BUBBLES = ['#8ff2ff', '#d8fbff', '#5fd0ff'].map((c) => new THREE.Color(c));
const REACH = 520;

export class Celebration {
  constructor(scene) {
    this.papers = Array.from({ length: PAPERS }, () => ({ age: 9, life: 1, at: new THREE.Vector3(0, -99, 0), v: new THREE.Vector3(), spin: 0 }));
    this.nextPaper = 0;
    const paper = new THREE.PlaneGeometry(0.13, 0.2);
    this.paperMesh = new THREE.InstancedMesh(paper, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), PAPERS);
    this.paperMesh.frustumCulled = false;
    this.paperMesh.visible = false;
    for (let i = 0; i < PAPERS; i++) this.paperMesh.setColorAt(i, COLORS[i % COLORS.length]);
    this.dummy = new THREE.Object3D();

    this.lanterns = Array.from({ length: LANTERNS }, () => ({ x: 0, y: -999, z: 0, rise: 0, sway: 0, wait: 0 }));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(LANTERNS * 3).fill(-999), 3));
    this.lanternPoints = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTexture(), color: '#ffb45e', size: 6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.lanternPoints.frustumCulled = false;
    this.lanternPoints.renderOrder = 4;
    this.lanternPoints.visible = false;
    this.lanternTime = 0;

    this.wave = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 72, 1, true).translate(0, 0.5, 0), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uPower: { value: 0 } },
      vertexShader: 'varying float vUp; void main() { vUp = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform float uPower; varying float vUp; void main() { gl_FragColor = vec4(vec3(1.0, 0.8, 0.42) * uPower * pow(1.0 - vUp, 2.0), 1.0); }',
    }));
    this.wave.visible = false;
    this.wave.frustumCulled = false;
    this.wave.renderOrder = 4;
    this.waveTime = 9;
    scene.add(this.paperMesh, this.lanternPoints, this.wave);
  }

  confetti(x, y, z, count = 70, drift = null, kind = 'confetti') {
    for (let i = 0; i < count; i++) {
      const p = this.papers[this.nextPaper];
      this.nextPaper = (this.nextPaper + 1) % PAPERS;
      const a = Math.random() * TAU;
      const out = 0.8 + Math.random() * 2.6;
      p.at.set(x, y, z);
      p.v.set(Math.cos(a) * out, 3.5 + Math.random() * 4, Math.sin(a) * out);
      if (drift) p.v.addScaledVector(drift, 1.25);
      p.drag = drift ? 0.35 : 1.5;
      p.age = 0;
      p.life = 2.2 + Math.random() * 1.6;
      p.spin = Math.random() * 9;
      if (p.kind === kind) continue;
      p.kind = kind;
      p.size = { letters: 1.9, bubbles: 1.4 }[kind] ?? 1;
      const colors = { letters: LETTERS, bubbles: BUBBLES }[kind] ?? COLORS;
      this.paperMesh.setColorAt(this.papers.indexOf(p), colors[i % colors.length]);
      this.paperMesh.instanceColor.needsUpdate = true;
    }
  }

  /** Lanterns rise one after another from around a place. */
  releaseLanterns(field, x, z, spread = 60, within = 7) {
    for (const l of this.lanterns) {
      const [a, d] = [Math.random() * TAU, 8 + Math.sqrt(Math.random()) * spread];
      Object.assign(l, { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, wait: Math.random() * within, rise: 2 + Math.random() * 1.8, sway: Math.random() * 6 });
      l.ground = Math.max(0, field.sample(l.x, l.z)) + 1;
      l.y = -999;
    }
    this.lanternTime = 45;
  }

  /** The wave of light that rolls out over land and sea. */
  sendWave(x, y, z) {
    this.wave.position.set(x, y, z);
    this.waveTime = 0;
  }

  update(dt, wind, eye) {
    this.eye = eye;
    this.updatePapers(dt);
    this.lanternTime = Math.max(0, this.lanternTime - dt);
    this.lanternPoints.visible = this.lanternTime > 0;
    if (this.lanternTime > 0) {
      const { position } = this.lanternPoints.geometry.attributes;
      this.lanterns.forEach((l, i) => {
        l.wait -= dt;
        if (l.wait < 0) {
          l.y = l.y < -900 ? l.ground : l.y + l.rise * dt;
          l.x += (0.5 + wind * 1.4 + Math.sin(l.sway + l.y * 0.1) * 0.6) * dt;
        }
        position.setXYZ(i, l.x, l.y, l.z);
      });
      position.needsUpdate = true;
      this.lanternPoints.material.opacity = clamp(this.lanternTime / 10);
    }
    this.waveTime += dt;
    const t = this.waveTime / 4.2;
    this.wave.visible = t < 1;
    if (t < 1) {
      const r = 4 + REACH * (1 - (1 - t) ** 2);
      this.wave.scale.set(r, 10 + t * 26, r);
      this.wave.material.uniforms.uPower.value = (1 - t) ** 1.4 * 0.9;
    }
    // Every lamp and window flares while the wave passes.
    worldUniforms.uJoy.value = clamp(1 - Math.abs(this.waveTime - 1.6) / 3.4) * 0.9;
  }

  updatePapers(dt) {
    let alive = false;
    this.papers.forEach((p, i) => {
      p.age += dt;
      if (p.age < p.life) {
        alive = true;
        p.v.y -= 7 * dt;
        p.v.multiplyScalar(1 - p.drag * dt);
        p.v.y = Math.max(p.v.y, -1.5);
        p.at.addScaledVector(p.v, dt);
        this.dummy.position.copy(p.at);
        this.dummy.rotation.set(p.age * 6 + p.spin, p.age * 4 + p.spin * 2, p.spin);
        this.dummy.scale.setScalar(clamp((p.life - p.age) * 3) * clamp((this.eye.distanceTo(p.at) - 2.2) / 5, 0, 1));
      } else this.dummy.scale.setScalar(0);
      this.dummy.updateMatrix();
      this.paperMesh.setMatrixAt(i, this.dummy.matrix);
    });
    this.paperMesh.visible = alive;
    if (alive) this.paperMesh.instanceMatrix.needsUpdate = true;
  }
}
