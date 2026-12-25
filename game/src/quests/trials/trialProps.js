// Small things every lamp trial needs: a living flame, letters in the air, and a thing made of coloured parts.
import * as THREE from '../../../vendor/three.module.min.js';
import { glowTexture, materials } from '../../core/materials.js';
import { MeshBuilder } from '../../core/meshBuilder.js';

export function build(draw, material = materials.solid) {
  const b = new MeshBuilder();
  draw(b);
  return b.mesh(material);
}

let glow = null;

export function createGlow(color, size) {
  glow ??= glowTexture();
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  s.scale.setScalar(size);
  return s;
}

/** A flame on a pole or a bow. size 0..1 is how alive it is. */
export class Flame {
  constructor(parent, scale = 1) {
    this.scale = scale;
    this.root = new THREE.Group();
    this.fire = build((b) => {
      b.ball(0.3, '#ff7a1e', { y: 0.28, sy: 1.1, detail: 9, glow: -1.5, dark: 0 });
      b.cone(0.26, 0.75, '#ff7a1e', { y: 0.38, sides: 9, glow: -1.5, dark: 0 });
      b.ball(0.18, '#ffe27a', { y: 0.22, z: 0.16, detail: 8, glow: -2, dark: 0 });
      b.ball(0.18, '#ffe27a', { y: 0.22, z: -0.16, detail: 8, glow: -2, dark: 0 });
    });
    this.halo = createGlow('#ffb04a', 3);
    this.halo.position.y = 0.4;
    this.root.add(this.fire, this.halo);
    parent.add(this.root);
  }

  update(time, size, lean = 0) {
    const s = this.scale * (0.25 + size * 0.95) * (1 + Math.sin(time * 19) * 0.06 + Math.sin(time * 31) * 0.05);
    this.fire.visible = size > 0.01;
    this.fire.scale.set(s, s * (1.1 - Math.abs(lean) * 0.3), s);
    this.fire.rotation.z = lean + Math.sin(time * 13) * 0.08;
    this.halo.scale.setScalar(this.scale * (0.6 + size * 4.4));
    this.halo.material.opacity = size > 0.01 ? 0.75 : 0;
  }
}

/** Big letters that always face the camera. */
export function createSign(text, { color = '#16283c', back = '#fff6e4', size = 1 } = {}) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  if (back) {
    g.fillStyle = back;
    g.beginPath();
    g.roundRect(8, 8, 112, 112, 26);
    g.fill();
  }
  g.fillStyle = color;
  g.font = '800 88px "Trebuchet MS", sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(text, 64, 70);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map, transparent: true, depthTest: false, fog: false }));
  s.userData.own = true;
  s.renderOrder = 9;
  s.scale.setScalar(size);
  return s;
}
