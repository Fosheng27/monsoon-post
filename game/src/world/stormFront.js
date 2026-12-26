// The storm front: a wall of rain that pushes in from the west each afternoon and falls back at dawn. No lit lamp lets it pass.
import * as THREE from '../../vendor/three.module.min.js';
import { LAMP_REACH } from '../places/lighthouses.js';
import { LIGHTHOUSES } from './regions.js';
import { TAU, clamp, ease, lerp, smoothstep } from '../core/mathTools.js';
import { worldUniforms } from '../core/materials.js';

/** Metres inside the rain before it counts as being in it, for bolts and for roads. */
export const WELL_INSIDE = 12;
const HEIGHT = 215;
/** Where the front goes when there is no storm at all. */
const GONE = -2300;
const FASTEST = 85;
const LAMPS = LIGHTHOUSES.length;
const ROWS = 9;
const RING = 120;
const SPAN = 2600;
/** Slow bends in the front, the same in the shader: [height, length, start, drift]. */
const BENDS = [[46, 0.0061, 1.3, 0.05], [24, 0.0173, 0, -0.08]];
const bendGlsl = BENDS.map(([a, k, p, w]) => `${a.toFixed(1)} * sin(z * ${k} + ${p.toFixed(1)} + uTime * ${w})`).join(' + ');

const SHARED = `
  uniform float uTime; uniform float uFront; uniform vec3 uLamps[${LAMPS}];
  float edgeAt(float z) { return uFront + ${bendGlsl}; }`;

// at.x runs along the wall, at.y up it; lamp is -1 for the front itself and else the number of a lamp's circle.
const VERTEX = `
  attribute vec2 at; attribute float lamp;
  varying vec2 vAt; varying vec2 vBase; varying float vLean; varying float vLamp; varying float vFar;
  ${SHARED}
  void main() {
    float lean = at.y * at.y * 40.0;
    vec2 base; vec2 out2;
    if (lamp < -0.5) {
      float z = (at.x - 0.5) * ${(SPAN * 2).toFixed(1)};
      base = vec2(edgeAt(z), z); out2 = vec2(1.0, 0.0);
      vAt = vec2(z / 90.0, at.y);
    } else {
      vec3 l = uLamps[int(lamp + 0.5)];
      vec2 dir = vec2(cos(at.x * 6.283185), sin(at.x * 6.283185));
      base = l.xy + dir * l.z; out2 = -dir;
      vAt = vec2(at.x * 32.0, at.y);
    }
    vLamp = lamp; vLean = lean;
    vec2 p = base + out2 * lean;
    vBase = p;
    vec4 mv = viewMatrix * vec4(p.x, at.y * ${HEIGHT.toFixed(1)} - 1.0, p.y, 1.0);
    vFar = -mv.z;
    gl_Position = projectionMatrix * mv;
  }`;

const FRAGMENT = `
  uniform sampler2D uNoise; uniform float uNight; uniform float uFlash; uniform float uInside; uniform float uPower;
  uniform vec3 uHorizon; uniform vec3 uSunColor;
  varying vec2 vAt; varying vec2 vBase; varying float vLean; varying float vLamp; varying float vFar;
  ${SHARED}
  vec3 cloud(float along, float up, float fine, float tall, float drift) { return texture2D(uNoise, vec2(along * fine + uTime * drift, up * tall - uTime * (tall * 0.0075))).rgb; }
  void main() {
    // The wall leans outward, so each piece is cut where the others stand at this height: no cracks at the joints.
    for (int i = 0; i < ${LAMPS}; i++) {
      if (abs(float(i) - vLamp) < 0.5) { if (uLamps[i].z < 6.0) discard; continue; }
      if (distance(vBase, uLamps[i].xy) < uLamps[i].z - vLean) discard;
    }
    if (vLamp > -0.5 && vBase.x > edgeAt(vBase.y) + vLean) discard;
    float up = vAt.y; float s = vAt.x;
    // The cloud is laid on by place, not by piece, so the pieces also match where they meet.
    vec2 facing = vLamp < -0.5 ? vec2(1.0, 0.0) : normalize(vBase - uLamps[int(vLamp + 0.5)].xy);
    float side = smoothstep(0.35, 0.65, facing.x * facing.x);
    vec3 big = mix(cloud(vBase.x + 700.0, up, 0.0007, 0.55, 0.0), cloud(vBase.y, up, 0.0007, 0.55, 0.0), side);
    vec3 puff = mix(cloud(vBase.x + 700.0, up, 0.0028, 1.7, 0.004), cloud(vBase.y, up, 0.0028, 1.7, 0.004), side);
    float crest = 0.70 + (big.r - 0.5) * 0.52 + (puff.g - 0.5) * 0.16;
    // Far to the north and south the wall sinks into the sea haze.
    if (vLamp < -0.5) crest *= smoothstep(2580.0, 1300.0, abs(vBase.y));
    float body = smoothstep(crest, crest - 0.02, up);
    // Curtains of rain, drawn out long and falling.
    float rain = texture2D(uNoise, vec2(s * 1.5, up * 0.22 + uTime * 0.11)).g;
    float veil = texture2D(uNoise, vec2(s * 0.5 - uTime * 0.008, up * 0.12 + uTime * 0.05)).r;
    vec3 navy = mix(vec3(0.008, 0.018, 0.070), vec3(0.026, 0.055, 0.150), clamp(veil * 1.2 - 0.2 + (big.g - 0.5) * 0.7, 0.0, 1.0));
    navy += vec3(0.020, 0.036, 0.075) * smoothstep(0.52, 0.74, rain) * smoothstep(0.75, 0.2, up);
    float light = 1.0 - uNight * 0.78;
    vec3 cream = mix(vec3(0.58, 0.56, 0.62), vec3(1.0, 0.92, 0.76), smoothstep(0.34, 0.62, puff.b)) * mix(vec3(1.0), uSunColor + 0.35, 0.35);
    float lip = smoothstep(0.20, 0.03, crest - up + (puff.r - 0.5) * 0.24);
    vec3 color = mix(navy, cream, lip);
    // Spray where the rain meets the ground.
    color = mix(color, vec3(0.36, 0.48, 0.62), smoothstep(0.045, 0.0, up - puff.g * 0.03) * 0.5);
    color *= light;
    color += vec3(0.62, 0.72, 1.0) * uFlash * smoothstep(0.42, 0.72, big.b) * (0.35 + 0.65 * puff.r);
    color = mix(color, uHorizon, clamp(1.0 - exp(-vFar * 0.00016), 0.0, 0.22));
    // From within, daylight shows through the last of the rain.
    vec3 way = mix(vec3(1.0, 0.78, 0.44), vec3(0.42, 0.50, 0.62), smoothstep(0.0, 0.42, up)) * light;
    color = mix(color, way + 0.12 * (rain - 0.5), uInside);
    float alpha = body * mix(0.97, 0.34 + 0.4 * smoothstep(0.45, 0.7, rain), uInside) * uPower;
    alpha *= smoothstep(2.0, 16.0, vFar);
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(color, alpha);
    #include <colorspace_fragment>
  }`;

function curtainGeometry() {
  const at = [];
  const lamp = [];
  const index = [];
  const wall = (columns, id) => {
    const from = lamp.length;
    for (let i = 0; i <= columns; i++) {
      for (let k = 0; k < ROWS; k++) {
        at.push(i / columns, k / (ROWS - 1));
        lamp.push(id);
        if (i === columns || k === ROWS - 1) continue;
        const a = from + i * ROWS + k;
        index.push(a, a + ROWS, a + 1, a + 1, a + ROWS, a + ROWS + 1);
      }
    }
  };
  wall(220, -1);
  for (let i = 0; i < LAMPS; i++) wall(RING, i);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(lamp.length * 3), 3));
  g.setAttribute('at', new THREE.Float32BufferAttribute(at, 2));
  g.setAttribute('lamp', new THREE.Float32BufferAttribute(lamp, 1));
  g.setIndex(index);
  return g;
}

export class StormFront {
  constructor(game) {
    this.game = game;
    this.lamps = LIGHTHOUSES.map((l) => new THREE.Vector3(l.x, l.z, 0));
    this.x = GONE;
    this.power = 0;
    /** 0 in the sun, 1 in the thick of it: for whoever is looking. */
    this.soak = 0;
    this.uniforms = {
      ...worldUniforms, uFront: { value: GONE }, uLamps: { value: this.lamps }, uFlash: { value: 0 }, uInside: { value: 0 }, uPower: { value: 0 },
    };
    this.curtain = new THREE.Mesh(curtainGeometry(), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: this.uniforms }));
    this.curtain.frustumCulled = false;
    this.curtain.renderOrder = 3.5;
    game.scene.add(this.curtain);
  }

  // ---- where it stands ----

  /** The furthest it comes on a day like this one; closeness is 0 on the first morning and 1 at landfall. */
  peak(closeness) {
    return lerp(-600, 1300, closeness ** 0.85);
  }

  /** Out at sea in the morning, in from lunch until dusk, back at dawn. */
  goalAt(hour, closeness) {
    const far = this.peak(closeness);
    const rest = lerp(-1450, -350, closeness);
    const push = Math.max(smoothstep(12.2, 17.6, hour), 1 - smoothstep(4.6, 7.8, hour));
    // At landfall it has come to stay.
    return lerp(lerp(rest, far, push), far, smoothstep(0.93, 1, closeness));
  }

  /** No front on the first round, none once the seven lamps burn, and none while the great wave is about. */
  get called() {
    const { journey, playing } = this.game;
    return playing && journey.lesson.over && !journey.finished;
  }

  /** How far the front can come tonight, for the chart. */
  tonight(closeness) {
    return this.called ? this.peak(closeness) : null;
  }

  edgeAt(z, x = this.x) {
    const t = worldUniforms.uTime.value;
    return BENDS.reduce((sum, [a, k, p, w]) => sum + a * Math.sin(z * k + p + t * w), x);
  }

  /** Metres inside the storm, now or with the front elsewhere; negative in the open. */
  depthAt(x, z, front = this.x) {
    let depth = this.edgeAt(z, front) - x;
    for (const l of this.lamps) if (l.z > 6) depth = Math.min(depth, Math.hypot(l.x - x, l.y - z) - l.z);
    return depth;
  }

  covers({ x, z }) {
    return this.power > 0.5 && this.depthAt(x, z) > 0;
  }

  /** At once where the clock says, for a season that has just been opened. */
  settle(closeness) {
    const { journey } = this.game;
    this.lamps.forEach((l, i) => (l.z = journey.lit.includes(LIGHTHOUSES[i].id) ? LAMP_REACH : 0));
    this.x = this.called ? this.goalAt(journey.hour, closeness) : GONE;
    this.power = this.called && !this.game.storm.active ? 1 : 0;
  }

  update(dt, closeness, flash) {
    const { game } = this;
    const { journey } = game;
    const goal = this.called ? this.goalAt(journey.hour, closeness) : GONE;
    // After a rest the clock jumps; the storm still has to walk.
    this.x += clamp((goal - this.x) * ease(0.7, dt), -FASTEST * dt, FASTEST * dt);
    this.lamps.forEach((l, i) => {
      const want = journey.lit.includes(LIGHTHOUSES[i].id) ? LAMP_REACH : 0;
      if (l.z !== want) l.z = Math.abs(want - l.z) < 0.5 ? want : l.z + clamp((want - l.z) * ease(0.55, dt), -400 * dt, 170 * dt);
    });
    const wanted = game.storm.active && !game.storm.kind.dry || (!this.called && this.x < GONE + 60) ? 0 : 1;
    this.power += clamp(wanted - this.power, -dt * 0.9, dt * 0.45);
    const eye = game.camera.position;
    this.soak = this.power * smoothstep(-4, 12, this.depthAt(eye.x, eye.z));
    this.curtain.visible = this.power > 0.01 && this.x > GONE + 200;
    const u = this.uniforms;
    u.uFront.value = this.x;
    u.uPower.value = this.power;
    u.uInside.value = this.soak;
    u.uFlash.value = flash;
    // Seen from outside, the near side of a bite hides the far one.
    this.curtain.material.depthWrite = this.soak < 0.4;
  }

  // ---- on paper ----

  /** The covered part of a chart, hatched, with a bite out of it round every lit lamp. project(x, z) gives chart pixels. */
  draw(g, project, scale, box, closeness = null) {
    if (this.power < 0.3 || !this.curtain.visible) return;
    const line = (x) => {
      const points = [];
      for (let z = -1500; z <= 1500; z += 60) points.push(project(this.edgeAt(z, x), z));
      return points;
    };
    const trace = (points) => points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    const lit = this.lamps.filter((l) => l.z > 6);
    const circle = (l) => {
      const [x, y] = project(l.x, l.y);
      g.moveTo(x + l.z * scale, y);
      g.arc(x, y, l.z * scale, 0, TAU);
    };
    /** Keep the pen out of these lamps' circles. */
    const spare = (lamps) => {
      for (const l of lamps) {
        g.beginPath();
        g.rect(-50, -50, box.width + 100, box.height + 100);
        circle(l);
        g.clip('evenodd');
      }
    };
    const cloud = () => {
      g.beginPath();
      trace([...line(this.x), project(-3600, 1500), project(-3600, -1500)]);
      g.closePath();
    };
    // The edge is walked point by point, so its pieces meet in round joints instead of being cut off.
    const dry = (x, z, but) => lit.some((l) => l !== but && Math.hypot(l.x - x, l.y - z) < l.z);
    const walk = (points) => {
      let drawing = false;
      for (const [x, z, seen] of points) {
        if (seen) g[drawing ? 'lineTo' : 'moveTo'](...project(x, z));
        drawing = seen;
      }
    };
    const edge = (at, bites) => {
      g.beginPath();
      walk(Array.from({ length: 501 }, (_, i) => [this.edgeAt(i * 6 - 1500, at), i * 6 - 1500]).map(([x, z]) => [x, z, !dry(x, z)]));
      if (!bites) return;
      for (const l of lit) {
        walk(Array.from({ length: 361 }, (_, i) => [l.x + Math.cos((i / 360) * TAU) * l.z, l.y + Math.sin((i / 360) * TAU) * l.z]).map(([x, z]) => [x, z, x < this.edgeAt(z) && !dry(x, z, l)]));
      }
    };
    g.save();
    g.lineJoin = 'round';
    g.save();
    spare(lit);
    cloud();
    g.save();
    g.clip();
    g.fillStyle = 'rgba(24, 32, 66, .60)';
    g.fillRect(0, 0, box.width, box.height);
    g.strokeStyle = 'rgba(214, 224, 250, .34)';
    g.lineWidth = Math.max(1.6, box.width / 330);
    const gap = g.lineWidth * 5;
    g.beginPath();
    for (let k = -box.height; k < box.width; k += gap) {
      g.moveTo(k, box.height);
      g.lineTo(k + box.height, 0);
    }
    g.stroke();
    g.restore();
    g.restore();
    g.lineCap = 'round';
    edge(this.x, true);
    this.strokeEdge(g, box);
    if (closeness !== null && this.peak(closeness) > this.x + 50) {
      edge(this.peak(closeness), false);
      g.setLineDash([11, 13]);
      g.strokeStyle = 'rgba(16, 24, 50, .75)';
      g.lineWidth = 6;
      g.stroke();
      g.strokeStyle = '#ffe9bd';
      g.lineWidth = 3;
      g.stroke();
      g.setLineDash([]);
    }
    g.restore();
  }

  strokeEdge(g, box) {
    const width = Math.max(3, box.width / 170);
    g.strokeStyle = '#141d3c';
    g.lineWidth = width * 2;
    g.stroke();
    g.strokeStyle = '#fff1d0';
    g.lineWidth = width;
    g.stroke();
  }
}
