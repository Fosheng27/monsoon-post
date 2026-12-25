// Lightning that plays fair: a ring glows on the road, closes, and only then does the bolt come down.
import * as THREE from '../../vendor/three.module.min.js';
import { worldUniforms } from '../core/materials.js';
import { MeshBuilder } from '../core/meshBuilder.js';

/** Seconds of warning, and how close to the middle it hurts. */
export const WARNING = 1.5;
export const STRIKE_REACH = 2.5;
const AFTER = 0.3;

function bolt(seed) {
  const b = new MeshBuilder();
  let last = [0, 0, 0];
  for (let i = 1; i <= 9; i++) {
    const next = [Math.sin(i * 2.3 + seed) * 1.5, i * 7, Math.cos(i * 3.1 + seed) * 1.5];
    b.beam(last, next, 0.2, '#ffffff', { sides: 4 });
    if (i % 3 === 1) b.beam(next, [next[0] + Math.sin(seed + i) * 6, next[1] - 5, next[2] + Math.cos(seed + i) * 6], 0.09, '#ffffff', { sides: 3 });
    last = next;
  }
  return new THREE.Mesh(b.geometry(), new THREE.MeshBasicMaterial({ color: '#dff2ff', fog: false }));
}

export class LightningStrikes {
  constructor(scene, collision) {
    this.collision = collision;
    this.slots = [0, 1, 2].map((i) => {
      const ring = new THREE.Mesh(new THREE.PlaneGeometry(8, 8).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8, uniforms: { uTime: worldUniforms.uTime, uAge: { value: 0 } },
        vertexShader: 'varying vec2 vAt; void main() { vAt = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: `uniform float uTime; uniform float uAge; varying vec2 vAt;
          void main() { float d = length(vAt); float edge = smoothstep(0.1, 0.0, abs(d - 0.66)); float closing = smoothstep(0.07, 0.0, abs(d - 0.66 * (1.0 - uAge)));
            float beat = 0.65 + 0.35 * sin(uTime * (12.0 + uAge * 26.0)); gl_FragColor = vec4(vec3(1.0, 0.16, 0.42) * (edge * beat * 1.5 + closing * 1.5 + step(d, 0.66) * (0.16 + uAge * 0.42) * beat), 1.0); }`,
      }));
      const flash = bolt(i * 1.7);
      ring.renderOrder = 5;
      ring.visible = flash.visible = false;
      scene.add(ring, flash);
      return { ring, flash, age: 99, x: 0, z: 0, struck: true };
    });
  }

  clear() {
    for (const s of this.slots) {
      s.age = 99;
      s.struck = true;
      s.ring.visible = s.flash.visible = false;
    }
  }

  call(x, z) {
    const slot = this.slots.reduce((a, b) => (a.age > b.age ? a : b));
    const y = this.collision.groundAt(x, z, 1e5);
    Object.assign(slot, { x, z, age: 0, struck: false });
    slot.ring.position.set(x, y + 0.12, z);
    slot.flash.position.set(x, y, z);
  }

  /** onStrike(x, z) is called at the moment one comes down. */
  update(dt, onStrike) {
    for (const s of this.slots) {
      s.age += dt;
      s.ring.visible = s.age < WARNING;
      s.ring.material.uniforms.uAge.value = s.age / WARNING;
      s.flash.visible = s.age >= WARNING && s.age < WARNING + AFTER && Math.floor(s.age * 30) % 3 !== 1;
      if (s.age < WARNING || s.struck) continue;
      s.struck = true;
      onStrike(s.x, s.z);
    }
  }
}
