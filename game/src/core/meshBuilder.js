// Builds one merged low-poly mesh out of many coloured parts, so a whole village costs one draw call.
import * as THREE from '../../vendor/three.module.min.js';

const cache = new Map();
const cached = (key, make) => {
  if (!cache.has(key)) cache.set(key, make());
  return cache.get(key);
};
const flatShaded = (geometry) => {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.computeVertexNormals();
  return g;
};
/** A ridge-roof prism, one unit wide, tall and deep, sitting on y = 0. */
const gable = () => {
  const s = new THREE.Shape([new THREE.Vector2(-0.5, 0), new THREE.Vector2(0.5, 0), new THREE.Vector2(0, 1)]);
  return flatShaded(new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5));
};

const tint = new THREE.Color();
const point = new THREE.Vector3();
const normalMatrix = new THREE.Matrix3();

export class MeshBuilder {
  constructor() {
    this.position = [];
    this.normal = [];
    this.color = [];
    this.extra = [];
    this.index = [];
    this.stack = [new THREE.Matrix4()];
  }

  /** Draw parts inside a moved and turned frame. */
  at(x, y, z, turn, draw, scale = 1) {
    const m = new THREE.Matrix4().makeRotationY(turn).scale(new THREE.Vector3(scale, scale, scale)).setPosition(x, y, z);
    this.stack.push(this.stack.at(-1).clone().multiply(m));
    draw(this);
    this.stack.pop();
    return this;
  }

  /**
   * Add a geometry. Options: x y z, rx ry rz, sx sy sz; glow (lit at night; negative is always lit);
   * sway (number, or a function of local height); dark (how much darker the bottom is).
   */
  add(geometry, color, o = {}) {
    const euler = new THREE.Euler(o.rx ?? 0, o.ry ?? 0, o.rz ?? 0, 'YXZ');
    const local = new THREE.Matrix4().compose(
      new THREE.Vector3(o.x ?? 0, o.y ?? 0, o.z ?? 0),
      new THREE.Quaternion().setFromEuler(euler),
      new THREE.Vector3(o.sx ?? 1, o.sy ?? 1, o.sz ?? 1),
    );
    const matrix = this.stack.at(-1).clone().multiply(local);
    normalMatrix.getNormalMatrix(matrix);
    const { position, normal } = geometry.attributes;
    const start = this.position.length / 3;
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;
    const dark = o.dark ?? 0.16;
    tint.set(color);
    for (let i = 0; i < position.count; i++) {
      point.fromBufferAttribute(position, i);
      const up = max.y > min.y ? (point.y - min.y) / (max.y - min.y) : 1;
      const shade = 1 - dark * (1 - up);
      const sway = typeof o.sway === 'function' ? o.sway(point, up) : (o.sway ?? 0);
      point.applyMatrix4(matrix);
      this.position.push(point.x, point.y, point.z);
      point.fromBufferAttribute(normal, i).applyMatrix3(normalMatrix).normalize();
      this.normal.push(point.x, point.y, point.z);
      this.color.push(tint.r * shade, tint.g * shade, tint.b * shade);
      this.extra.push(o.glow ?? 0, sway);
    }
    if (geometry.index) for (let i = 0; i < geometry.index.count; i++) this.index.push(start + geometry.index.getX(i));
    else for (let i = 0; i < position.count; i++) this.index.push(start + i);
    return this;
  }

  /** A box standing on y. */
  box(w, h, d, color, o = {}) {
    const g = cached('box', () => new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0));
    return this.add(g, color, { ...o, sx: w, sy: h, sz: d });
  }

  /** A tapered cylinder standing on y. */
  tube(bottom, top, h, color, o = {}) {
    const sides = o.sides ?? 10;
    const ratio = Math.round((top / bottom) * 100) / 100;
    const g = cached(`tube${sides}/${ratio}/${o.open ? 1 : 0}`, () => new THREE.CylinderGeometry(ratio, 1, 1, sides, 1, !!o.open).translate(0, 0.5, 0));
    return this.add(g, color, { ...o, sx: bottom, sy: h, sz: bottom });
  }

  cone(r, h, color, o = {}) {
    const sides = o.sides ?? 10;
    return this.add(cached(`cone${sides}`, () => flatShaded(new THREE.ConeGeometry(1, 1, sides).translate(0, 0.5, 0))), color, { ...o, sx: r, sy: h, sz: r });
  }

  ball(r, color, o = {}) {
    const g = cached(`ball${o.detail ?? 12}`, () => new THREE.SphereGeometry(1, o.detail ?? 12, Math.ceil((o.detail ?? 12) * 0.7)));
    return this.add(g, color, { ...o, sx: r * (o.sx ?? 1), sy: r * (o.sy ?? 1), sz: r * (o.sz ?? 1) });
  }

  /** A faceted boulder or leaf clump. */
  rock(r, color, o = {}) {
    const seed = o.seed ?? 0;
    const g = cached(`rock${seed}/${o.detail ?? 1}`, () => {
      const base = new THREE.IcosahedronGeometry(1, o.detail ?? 1);
      const p = base.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const k = 1 + 0.2 * Math.sin(p.getX(i) * 5.1 + seed) * Math.cos(p.getY(i) * 4.3 + seed * 2) + 0.12 * Math.sin(p.getZ(i) * 7.7 + seed * 3);
        p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k);
      }
      return flatShaded(base);
    });
    return this.add(g, color, { ...o, sx: r * (o.sx ?? 1), sy: r * (o.sy ?? 1), sz: r * (o.sz ?? 1) });
  }

  roof(w, h, d, color, o = {}) {
    return this.add(cached('gable', gable), color, { dark: 0.05, ...o, sx: w, sy: h, sz: d });
  }

  /** A straight pole between two points. */
  beam(a, b, r, color, o = {}) {
    const from = new THREE.Vector3(...a);
    const to = new THREE.Vector3(...b);
    const length = from.distanceTo(to);
    const g = cached(`beam${o.sides ?? 6}`, () => new THREE.CylinderGeometry(1, 1, 1, o.sides ?? 6).translate(0, 0.5, 0));
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), to.sub(from).normalize());
    const e = new THREE.Euler().setFromQuaternion(q, 'YXZ');
    return this.add(g, color, { dark: 0, ...o, x: a[0], y: a[1], z: a[2], rx: e.x, ry: e.y, rz: e.z, sx: r, sy: length, sz: o.flat ?? r });
  }

  torus(radius, thick, color, o = {}) {
    const key = `torus${(thick / radius).toFixed(3)}/${o.arc ?? 0}/${o.segments ?? 24}`;
    const g = cached(key, () => new THREE.TorusGeometry(1, thick / radius, o.sides ?? 6, o.segments ?? 24, o.arc ?? Math.PI * 2));
    return this.add(g, color, { ...o, sx: radius, sy: radius, sz: radius });
  }

  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.color, 3));
    g.setAttribute('extra', new THREE.Float32BufferAttribute(this.extra, 2));
    g.setIndex(this.index);
    return g;
  }

  mesh(material, { cast = true, receive = true } = {}) {
    const m = new THREE.Mesh(this.geometry(), material);
    m.castShadow = cast;
    m.receiveShadow = receive;
    return m;
  }
}
