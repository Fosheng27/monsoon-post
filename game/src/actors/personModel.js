// A jointed low-poly person: the courier, and every islander, from the same tailor.
import * as THREE from '../../vendor/three.module.min.js';
import { ease, lerp } from '../core/mathTools.js';
import { materials } from '../core/materials.js';
import { MeshBuilder } from '../core/meshBuilder.js';

const part = (draw) => {
  const b = new MeshBuilder();
  draw(b);
  return b.mesh(materials.solid);
};

function joint(parent, x, y, z, draw) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (draw) g.add(part(draw));
  parent.add(g);
  return g;
}

/** Fuse every part into one skinned mesh, each joint acting as a bone: one draw call for a whole person. */
function joinParts(root) {
  const parts = [];
  root.traverse((o) => o.isMesh && parts.push(o));
  const merged = { position: [], normal: [], color: [], extra: [] };
  const [index, skinIndex, skinWeight, bones] = [[], [], [], []];
  for (const mesh of parts) {
    const first = merged.position.length / 3;
    const { attributes } = mesh.geometry;
    for (const name in merged) for (const v of attributes[name].array) merged[name].push(v);
    for (const i of mesh.geometry.index.array) index.push(first + i);
    for (let i = 0; i < attributes.position.count; i++) {
      skinIndex.push(bones.length, 0, 0, 0);
      skinWeight.push(1, 0, 0, 0);
    }
    bones.push(mesh.parent);
    mesh.removeFromParent();
    mesh.geometry.dispose();
  }
  const g = new THREE.BufferGeometry();
  for (const name in merged) g.setAttribute(name, new THREE.Float32BufferAttribute(merged[name], name === 'extra' ? 2 : 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));
  g.setIndex(index);
  const skin = new THREE.SkinnedMesh(g, materials.solid);
  skin.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.95, 0), 1.7);
  skin.castShadow = skin.receiveShadow = true;
  root.add(skin);
  skin.bind(new THREE.Skeleton(bones, bones.map(() => new THREE.Matrix4())), new THREE.Matrix4());
  return skin;
}

const HATS = {
  courier: (b, c) => {
    b.ball(0.185, c, { y: 0.27, sy: 0.62, dark: 0.05 });
    b.tube(0.188, 0.188, 0.05, '#23446b', { y: 0.245, sides: 14 });
    b.box(0.25, 0.025, 0.17, '#23446b', { y: 0.245, z: 0.2, rx: 0.2 });
    b.box(0.07, 0.07, 0.02, '#ffd45e', { y: 0.285, z: 0.175, rx: -0.3 });
  },
  straw: (b, c) => {
    b.cone(0.4, 0.2, c, { y: 0.25, sides: 14 });
  },
  scarf: (b, c) => {
    b.ball(0.195, c, { y: 0.2, z: -0.02, sy: 0.95, dark: 0.1 });
  },
  band: (b, c) => b.tube(0.178, 0.178, 0.05, c, { y: 0.21, sides: 14 }),
};

/** look: { skin, coat, legs, boots, hair, hat, hatColor, scarf, bag, size } */
export function createPerson(look) {
  const root = new THREE.Group();
  const body = joint(root, 0, 0.88, 0);
  const torso = joint(body, 0, 0, 0, (b) => {
    b.tube(0.27, 0.19, 0.56, look.coat, { y: -0.08, sides: 12, dark: 0.25 });
    b.ball(0.2, look.coat, { y: 0.47, sy: 0.55, sx: 1.12 });
    b.tube(0.275, 0.275, 0.035, look.trim ?? '#f3e4c0', { y: -0.09, sides: 12 });
    for (const y of [0.08, 0.22, 0.36]) b.ball(0.02, '#f7efd8', { y, z: 0.235 - y * 0.09, detail: 5 });
    if (look.scarf) {
      b.torus(0.12, 0.055, look.scarf, { y: 0.55, rx: Math.PI / 2, sz: 1 });
    }
    if (look.bag) {
      b.beam([-0.2, 0.52, 0.05], [0.24, 0.02, 0.17], 0.026, '#7a4526');
      b.beam([-0.2, 0.52, -0.05], [0.24, 0.02, -0.17], 0.026, '#7a4526');
      b.box(0.13, 0.27, 0.36, look.bag, { x: 0.33, y: -0.2, rz: 0.05 });
      b.box(0.145, 0.12, 0.38, '#a7562c', { x: 0.335, y: -0.04, rz: 0.05 });
      b.box(0.02, 0.05, 0.06, '#ffd45e', { x: 0.412, y: -0.06 });
    }
  });
  const head = joint(torso, 0, 0.6, 0, (b) => {
    b.tube(0.065, 0.065, 0.12, look.skin, { y: -0.03 });
    b.ball(0.17, look.skin, { y: 0.17, sy: 1.08, dark: 0.08 });
    b.ball(0.178, look.hair, { y: 0.2, z: -0.025, sy: 1, dark: 0.1 });
    b.ball(0.16, look.skin, { y: 0.155, z: 0.03, sy: 1, dark: 0.05 });
    for (const x of [-0.062, 0.062]) {
      b.ball(0.022, '#20222c', { x, y: 0.175, z: 0.18, sy: 1.35, detail: 7 });
      b.ball(0.024, '#e88f78', { x: x * 1.6, y: 0.12, z: 0.163, detail: 6, sz: 0.4 });
    }
    b.ball(0.024, look.skin, { y: 0.14, z: 0.194, detail: 6 });
    b.box(0.05, 0.012, 0.012, '#a24a43', { y: 0.085, z: 0.18 });
    if (look.bun) b.ball(0.085, look.hair, { y: 0.24, z: -0.2 });
    HATS[look.hat]?.(b, look.hatColor);
  });
  const scarfTail = look.scarf ? joint(torso, 0.06, 0.52, -0.13, (b) => b.box(0.11, 0.5, 0.025, look.scarf, { y: -0.5, dark: 0 })) : null;
  const arm = (side) => {
    const upper = joint(torso, side * 0.235, 0.45, 0, (b) => b.beam([0, 0.02, 0], [side * 0.03, -0.27, 0], 0.068, look.coat, { sides: 8 }));
    const lower = joint(upper, side * 0.03, -0.27, 0, (b) => {
      b.beam([0, 0.02, 0], [0, -0.17, 0], 0.062, look.coat, { sides: 8 });
      b.beam([0, -0.15, 0], [0, -0.25, 0], 0.045, look.skin, { sides: 6 });
      b.ball(0.058, look.skin, { y: -0.27, detail: 7 });
    });
    return { upper, lower };
  };
  const leg = (side) => {
    const upper = joint(body, side * 0.11, -0.04, 0, (b) => b.beam([0, 0.02, 0], [0, -0.4, 0], 0.09, look.legs, { sides: 8 }));
    const lower = joint(upper, 0, -0.4, 0, (b) => {
      b.beam([0, 0.03, 0], [0, -0.22, 0], 0.062, look.skin, { sides: 8 });
      b.tube(0.085, 0.08, 0.26, look.boots, { y: -0.42 });
      b.box(0.15, 0.09, 0.28, look.boots, { y: -0.44, z: 0.05 });
    });
    return { upper, lower };
  };
  const person = { root, body, torso, head, scarfTail, armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1), blend: {} };
  root.scale.setScalar(look.size ?? 1);
  person.skin = joinParts(root);
  return person;
}

const REST = { bodyY: 0.88, lean: 0, twist: 0, headX: 0, armLx: 0.05, armLz: -0.12, elbowL: -0.2, armRx: 0.05, armRz: 0.12, elbowR: -0.2, legLx: 0, kneeL: 0, legRx: 0, kneeR: 0, scarf: 0.15 };

/** Choose a pose for how the person is moving, and ease into it. */
export function posePerson(person, dt, { speed = 0, stride = 0, state = 'ground', time = 0, wave = 0 }) {
  const p = { ...REST };
  const s = Math.sin(stride);
  const c = Math.cos(stride);
  if (state === 'ground') {
    const run = Math.min(speed / 6.5, 1.25);
    const swing = Math.min(1, speed / 2) * lerp(0.45, 0.95, Math.min(1, run));
    p.legLx = -s * swing;
    p.legRx = s * swing;
    p.kneeL = Math.max(0, c) * swing * 1.35 + run * 0.12;
    p.kneeR = Math.max(0, -c) * swing * 1.35 + run * 0.12;
    p.armLx = s * swing * 0.9;
    p.armRx = -s * swing * 0.9;
    p.elbowL = p.elbowR = -0.2 - run * 1.05;
    p.lean = run * 0.17;
    p.twist = s * swing * 0.14;
    p.bodyY = 0.88 - Math.abs(s) * 0.05 * swing + Math.sin(time * 1.8) * 0.006;
    p.scarf = 0.15 + run * 0.95 + Math.sin(time * 9) * 0.1 * run;
  } else if (state === 'air') {
    Object.assign(p, { legLx: -0.7, kneeL: 0.9, legRx: 0.25, kneeR: 0.5, armLz: -0.9, armRz: 0.9, elbowL: -0.5, elbowR: -0.5, scarf: 1.9 });
  } else if (state === 'glide') {
    Object.assign(p, { armLx: -2.9, armRx: -2.9, armLz: -0.35, armRz: 0.35, elbowL: 0, elbowR: 0, lean: 0.55, legLx: 0.35 + s * 0.08, legRx: 0.5, kneeL: 0.3, kneeR: 0.4, scarf: 1.7 });
  } else if (state === 'swim') {
    Object.assign(p, { lean: 1.2, headX: -0.9, armLx: -2.2 + s * 0.9, armRx: -2.2 - s * 0.9, legLx: c * 0.4, legRx: -c * 0.4, kneeL: 0.3, kneeR: 0.3, bodyY: 0.75 });
  } else if (state === 'sit') {
    Object.assign(p, { legLx: -1.45, legRx: -1.45, kneeL: 1.2, kneeR: 1.2, armLx: -0.95, armRx: -0.95, elbowL: -0.55, elbowR: -0.55, bodyY: 0.88 });
  }
  if (wave > 0) {
    p.armRx = -2.7;
    p.armRz = 0.35 + Math.sin(time * 9) * 0.35;
    p.elbowR = -0.4;
  }
  const k = ease(state === 'ground' ? 18 : 9, dt);
  const b = person.blend;
  for (const key in p) b[key] = b[key] === undefined ? p[key] : lerp(b[key], p[key], k);
  person.body.position.y = b.bodyY;
  person.body.rotation.x = state === 'swim' ? b.lean : 0;
  person.torso.rotation.set(state === 'swim' ? 0 : b.lean, b.twist, 0);
  person.head.rotation.set(b.headX - (state === 'swim' ? 0 : b.lean * 0.7), -b.twist, 0);
  person.armL.upper.rotation.set(b.armLx, 0, b.armLz);
  person.armR.upper.rotation.set(b.armRx, 0, b.armRz);
  person.armL.lower.rotation.x = b.elbowL;
  person.armR.lower.rotation.x = b.elbowR;
  person.legL.upper.rotation.x = b.legLx;
  person.legR.upper.rotation.x = b.legRx;
  person.legL.lower.rotation.x = b.kneeL;
  person.legR.lower.rotation.x = b.kneeR;
  if (person.scarfTail) person.scarfTail.rotation.x = b.scarf;
}

export const COURIER_LOOK = {
  skin: '#c98a5e', coat: '#f4b52e', trim: '#fff0c9', legs: '#2b5a7c', boots: '#6a3b26', hair: '#2a1d1a', bun: true,
  hat: 'courier', hatColor: '#2f6fa3', scarf: '#e8503a', bag: '#8f4f2b',
};
