// The cast of the roadside surprises: goats, dolphins, a runaway hat, race gates, telescopes and a rainbow.
import * as THREE from '../../vendor/three.module.min.js';
import { TAU } from '../core/mathTools.js';
import { materials, worldUniforms } from '../core/materials.js';
import { MeshBuilder } from '../core/meshBuilder.js';

const build = (draw, material = materials.solid) => {
  const b = new MeshBuilder();
  draw(b);
  return b.mesh(material);
};

export const createGoat = (coat, patch) => build((b) => {
  b.ball(0.36, coat, { y: 0.78, sz: 1.65, sx: 0.92 });
  b.ball(0.24, patch, { x: 0.13, y: 0.88, z: -0.2, sz: 1.2 });
  for (const x of [-0.18, 0.18]) for (const z of [-0.38, 0.38]) {
    b.beam([x, 0.62, z], [x, 0.08, z], 0.055, coat, { sides: 6 });
    b.box(0.12, 0.1, 0.14, '#3a3036', { x, z: z + 0.01 });
  }
  b.beam([0, 0.9, 0.45], [0, 1.28, 0.72], 0.13, coat, { sides: 8 });
  b.ball(0.17, coat, { y: 1.36, z: 0.82, sz: 1.35 });
  b.ball(0.1, '#f2dfc4', { y: 1.3, z: 1.0, detail: 9 });
  b.cone(0.06, 0.2, '#e9dcc6', { y: 1.05, z: 0.98, rx: Math.PI, sides: 5 });
  for (const s of [-1, 1]) {
    b.beam([s * 0.07, 1.48, 0.76], [s * 0.13, 1.72, 0.58], 0.035, '#b8a888', { sides: 5 });
    b.beam([s * 0.13, 1.72, 0.58], [s * 0.15, 1.7, 0.42], 0.024, '#b8a888', { sides: 5 });
    b.ball(0.09, coat, { x: s * 0.2, y: 1.4, z: 0.72, sy: 0.4, sz: 0.55, detail: 7 });
    b.ball(0.03, '#23232c', { x: s * 0.13, y: 1.42, z: 0.93, detail: 6 });
  }
  b.beam([0, 0.98, -0.55], [0, 1.16, -0.7], 0.05, coat, { sides: 5 });
  b.torus(0.15, 0.025, '#d8432f', { y: 1.08, z: 0.58, rx: 0.9 });
  b.ball(0.055, '#ffd45e', { y: 0.98, z: 0.72, detail: 7 });
});

export const createDolphin = () => build((b) => {
  const body = '#5f8fa8';
  b.ball(0.42, body, { sz: 2.7, sy: 0.95, dark: 0 });
  b.ball(0.34, '#e6f0ee', { y: -0.12, z: 0.1, sz: 2.7, sy: 0.85, dark: 0 });
  b.ball(0.13, body, { y: -0.03, z: 1.22, sz: 1.9 });
  b.cone(0.2, 0.42, body, { y: 0.34, z: -0.1, rx: -0.5, sx: 0.3, sides: 5 });
  for (const s of [-1, 1]) {
    b.ball(0.18, body, { x: s * 0.42, y: -0.18, z: 0.35, sx: 1.7, sy: 0.2, rz: s * -0.5 });
    b.ball(0.2, body, { x: s * 0.22, z: -1.24, sx: 1.4, sy: 0.18, sz: 0.8, ry: s * 0.5 });
    b.ball(0.035, '#17202a', { x: s * 0.27, y: 0.08, z: 0.86, detail: 6 });
  }
}, materials.glossy);

export const createRunawayHat = () => build((b) => {
  b.tube(0.42, 0.42, 0.03, '#e8cf8a', { y: 0.05, sides: 18 });
  b.ball(0.23, '#e8cf8a', { y: 0.08, sy: 0.8 });
  b.tube(0.24, 0.23, 0.07, '#b8437c', { y: 0.08, sides: 16 });
  for (let i = 0; i < 3; i++) b.ball(0.06, '#ffd45e', { x: 0.2 + i * 0.03, y: 0.13, z: 0.1 - i * 0.08, detail: 6 });
});

/** A bunting arch across the road; it turns gold when it is the next one. */
export function createGate(width) {
  const group = new THREE.Group();
  const frame = build((b) => {
    for (const s of [-1, 1]) {
      b.beam([s * width, -1, 0], [s * width, 5.2, 0], 0.11, '#fff1d2');
      b.tube(0.5, 0.35, 0.5, '#d8432f', { x: s * width, y: -0.1 });
      b.ball(0.2, '#ffd45e', { x: s * width, y: 5.3 });
    }
    for (let i = 0; i < 14; i++) {
      const t = (i + 0.5) / 14;
      const x = (t * 2 - 1) * width;
      const y = 5.1 - Math.sin(t * Math.PI) * 0.7;
      b.box((width * 2) / 14, 0.03, 0.03, '#7a5538', { x, y, dark: 0 });
      b.cone(0.26, 0.6, ['#e4573d', '#ffd45e', '#2b8f8a'][i % 3], { x, y, rx: Math.PI, sx: 1, sides: 3 });
    }
  });
  const ring = new THREE.Mesh(new THREE.PlaneGeometry(width * 2, 4.2).translate(0, 2.3, 0), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uTime: worldUniforms.uTime },
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uTime; varying vec2 vAt; void main() { float edge = pow(abs(vAt.x * 2.0 - 1.0), 5.0) + pow(1.0 - vAt.y, 4.0) * 0.7; gl_FragColor = vec4(vec3(1.0, 0.78, 0.25) * (edge * 0.6 + 0.12 + 0.06 * sin(uTime * 6.0 - vAt.y * 9.0)), 1.0); }',
  }));
  ring.renderOrder = 4;
  group.add(frame, ring);
  group.userData.ring = ring;
  group.visible = false;
  return group;
}

export function drawTelescope(b) {
  b.box(3.4, 0.16, 3, '#b98a58', { y: -0.02 });
  for (const s of [-1, 1]) {
    b.beam([s * 1.6, 0, 1.4], [s * 1.6, 1, 1.4], 0.06, '#7a5538');
    b.beam([s * 1.6, 0, -1.3], [s * 1.6, 1, -1.3], 0.06, '#7a5538');
    b.beam([s * 1.6, 0.95, 1.4], [s * 1.6, 0.95, -1.3], 0.05, '#7a5538');
  }
  b.beam([-1.6, 0.95, 1.4], [1.6, 0.95, 1.4], 0.05, '#7a5538');
  b.tube(0.2, 0.09, 1.15, '#2f6f86', { y: 0.1, z: 0.7 });
  b.beam([0, 1.25, 0.25], [0, 1.55, 1.25], 0.11, '#d9a441', { sides: 10 });
  b.beam([0, 1.2, 0.08], [0, 1.27, 0.3], 0.075, '#3a3036', { sides: 10 });
  b.beam([0, 1.53, 1.2], [0, 1.6, 1.42], 0.14, '#b8842c', { sides: 10 });
  b.box(1.3, 0.09, 0.42, '#8b6c4b', { y: 0.5, z: -0.9 });
  for (const x of [-0.5, 0.5]) b.box(0.09, 0.5, 0.36, '#8b6c4b', { x, z: -0.9 });
  b.beam([-1.4, 0, -1.2], [-1.4, 4.2, -1.2], 0.05, '#fff1d2');
  b.box(1.1, 0.7, 0.03, '#ffd45e', { x: -0.84, y: 3.4, z: -1.2 });
  b.box(1.1, 0.23, 0.035, '#d8432f', { x: -0.84, y: 3.4, z: -1.2 });
}

/** A yellow "!" that bobs over someone who would like a word. */
export function createCallMark() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#ffd45e';
  g.strokeStyle = '#1d2f45';
  g.lineWidth = 5;
  g.beginPath();
  g.arc(32, 32, 27, 0, TAU);
  g.fill();
  g.stroke();
  g.fillStyle = '#1d2f45';
  g.font = '700 46px Georgia, serif';
  g.textAlign = 'center';
  g.fillText('!', 32, 48);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const mark = new THREE.Sprite(new THREE.SpriteMaterial({ map, depthWrite: false }));
  mark.scale.setScalar(0.8);
  mark.visible = false;
  return mark;
}

export function createRainbow() {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false, uniforms: { uPower: { value: 0 } },
    vertexShader: 'varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform float uPower; varying vec2 vAt;
      void main() {
        float d = length(vAt - vec2(0.5, 0.0)) * 2.0; float t = (d - 0.84) / 0.13;
        if (t < 0.0 || t > 1.0) discard;
        vec3 c = 0.5 + 0.5 * cos(6.28318 * (vec3(1.0 - t) * 0.78 + vec3(0.0, 0.67, 0.33))); c = mix(c, vec3(1.0), 0.25);
        gl_FragColor = vec4(c, uPower * 0.62 * sin(t * 3.14159) * smoothstep(0.0, 0.22, vAt.y));
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2100, 1050).translate(0, 525, 0), material);
  mesh.renderOrder = 1;
  mesh.visible = false;
  return mesh;
}
