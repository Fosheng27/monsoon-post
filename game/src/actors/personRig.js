// Joints and bones: turns coloured parts hung on joints into one skinned mesh, so a whole person is one draw call.
import * as THREE from '../../vendor/three.module.min.js';
import { materials } from '../core/materials.js';
import { MeshBuilder } from '../core/meshBuilder.js';

const part = (draw) => {
  const b = new MeshBuilder();
  draw(b);
  return b.mesh(materials.solid);
};

export function joint(parent, x, y, z, draw) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  if (draw) g.add(part(draw));
  parent.add(g);
  return g;
}

/** Fuse every part into one skinned mesh, each joint acting as a bone. */
export function joinParts(root) {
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
