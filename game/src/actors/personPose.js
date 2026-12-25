// How people move: one table of joint angles per state, always eased into the next so nothing ever snaps.
import { clamp, ease, lerp } from '../core/mathTools.js';

const REST = {
  bodyY: 0.88, tilt: 0, sway: 0, lean: 0, twist: 0, headX: 0, headY: 0, headZ: 0, armLx: 0.04, armLz: -0.13, elbowL: -0.24, armRx: 0.04, armRz: 0.13, elbowR: -0.24,
  legLx: 0, legLz: 0, kneeL: 0, legRx: 0, legRz: 0, kneeR: 0, scarf: 0.12,
};

/** Standing still is never quite still: breath, a shift of weight, a look around. */
function idle(p, time) {
  const shift = Math.sin(time * 0.55);
  p.sway = shift * 0.035;
  p.bodyY = 0.872 + Math.sin(time * 1.9) * 0.005;
  p.lean = Math.sin(time * 1.9) * 0.012;
  p.kneeL = 0.05 + Math.max(0, shift) * 0.2;
  p.kneeR = 0.05 + Math.max(0, -shift) * 0.2;
  p.legLx = -p.kneeL * 0.5;
  p.legRx = -p.kneeR * 0.5;
  p.headY = Math.sin(time * 0.37) * Math.max(0, Math.sin(time * 0.21)) * 0.6;
  p.elbowL = p.elbowR = -0.3 + Math.sin(time * 1.9) * 0.03;
}

function stride(p, speed, phase, time) {
  const s = Math.sin(phase);
  const c = Math.cos(phase);
  const run = clamp((speed - 3.6) / 3.6);
  const swing = Math.min(1, speed / 1.6) * lerp(0.52, 0.98, run);
  p.legLx = -s * swing - run * 0.16;
  p.legRx = s * swing - run * 0.16;
  // The knee folds as the leg swings through, and gives a little as it takes the weight.
  p.kneeL = Math.max(0, c) * swing * lerp(1.15, 1.75, run) + Math.max(0, s) * 0.16 + run * 0.18;
  p.kneeR = Math.max(0, -c) * swing * lerp(1.15, 1.75, run) + Math.max(0, -s) * 0.16 + run * 0.18;
  p.armLx = s * swing * 0.85;
  p.armRx = -s * swing * 0.85;
  p.elbowL = -0.28 - run * 1.15 - Math.max(0, -s) * 0.25;
  p.elbowR = -0.28 - run * 1.15 - Math.max(0, s) * 0.25;
  p.armLz = -0.12 - run * 0.08;
  p.armRz = 0.12 + run * 0.08;
  p.lean = 0.035 + run * 0.2;
  p.twist = s * swing * 0.2;
  p.sway = c * swing * 0.05 * (1 - run * 0.5);
  p.bodyY = 0.872 - run * 0.025 + Math.abs(c) * swing * lerp(0.035, 0.07, run) - swing * 0.03;
  p.scarf = 0.15 + Math.min(1.1, speed * 0.16) + Math.sin(time * 11) * 0.12 * run;
}

const STATES = {
  air: (p, { vy }) => {
    const up = clamp(vy / 6, -1, 1);
    Object.assign(p, up > 0
      ? { legLx: -1.05 * up - 0.3, kneeL: 1.25, legRx: 0.35, kneeR: 0.45, armLz: -0.55, armRz: 0.55, armLx: -1.1 * up, armRx: -0.7 * up, elbowL: -0.8, elbowR: -0.8, lean: 0.12, scarf: 0.4 }
      : { legLx: -0.55, kneeL: 0.55, legRx: -0.2, kneeR: 0.35, armLz: -1.15, armRz: 1.15, elbowL: -0.35, elbowR: -0.35, lean: 0.1, scarf: 2 });
  },
  glide: (p, { phase }) => Object.assign(p, { armLx: -2.9, armRx: -2.9, armLz: -0.35, armRz: 0.35, elbowL: 0, elbowR: 0, lean: 0.55, legLx: 0.35 + Math.sin(phase) * 0.08, legRx: 0.5, kneeL: 0.3, kneeR: 0.4, scarf: 1.7 }),
  swim: (p, { phase }) => {
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    Object.assign(p, { tilt: 1.2, headX: -0.9, armLx: -2.2 + s * 0.9, armRx: -2.2 - s * 0.9, legLx: c * 0.4, legRx: -c * 0.4, kneeL: 0.3, kneeR: 0.3, bodyY: 0.75 });
  },
  /** At the wheel of the van. */
  drive: (p, { steer, time }) => Object.assign(p, {
    legLx: -1.42, legRx: -1.5, legLz: -0.12, legRz: 0.12, kneeL: 1.2, kneeR: 1.05, armLx: -1.12 - steer * 0.45, armRx: -1.12 + steer * 0.45, armLz: 0.1, armRz: -0.1,
    elbowL: -0.5 + steer * 0.3, elbowR: -0.5 - steer * 0.3, lean: 0.05, headY: steer * 0.7, headZ: -steer * 0.15, headX: Math.sin(time * 1.3) * 0.02,
  }),
  /** Sitting at the stern with one hand on the tiller. */
  sail: (p, { steer, time }) => Object.assign(p, {
    legLx: -1.45, legRx: -1.4, legLz: -0.2, legRz: 0.2, kneeL: 1.25, kneeR: 1.1, armRx: 0.35 + steer * 0.25, armRz: 0.5 + steer * 0.35, elbowR: -0.3, armLx: -0.55, armLz: 0.05, elbowL: -0.9,
    lean: 0.1, sway: -steer * 0.12, headY: steer * 0.6, scarf: 0.9 + Math.sin(time * 8) * 0.1,
  }),
};

/** Looped little jobs, posed for the tool in hand. */
const WORK = {
  broom: (p, t) => Object.assign(p, { armRx: -0.75, armRz: -0.15 + Math.sin(t * 3) * 0.25, elbowR: -0.55, armLx: -0.95, armLz: 0.25 + Math.sin(t * 3) * 0.2, elbowL: -0.6, twist: Math.sin(t * 3) * 0.3, lean: 0.2, headX: 0.25 }),
  rake: (p, t) => Object.assign(p, { armRx: -0.95 + Math.sin(t * 2) * 0.35, elbowR: -0.5, armLx: -1.1 + Math.sin(t * 2) * 0.35, armLz: 0.3, elbowL: -0.5, lean: 0.24 + Math.sin(t * 2) * 0.1, legLx: -0.3, legRx: 0.2, headX: 0.25 }),
  hammer: (p, t) => {
    const beat = Math.max(0, Math.sin(t * 5)) ** 2;
    Object.assign(p, { armRx: -0.55 - beat * 1.2, elbowR: -0.9 - beat * 0.5, armLx: -0.7, armLz: 0.2, elbowL: -0.7, lean: 0.35 - beat * 0.12, headX: 0.2 });
  },
  rod: (p, t) => Object.assign(p, { armRx: -0.75 + Math.sin(t * 0.8) * 0.06, elbowR: -0.55, armLx: -0.75, armLz: 0.35, elbowL: -0.8, headX: 0.12 }),
  can: (p, t) => Object.assign(p, { armRx: -0.95 + Math.sin(t * 1.4) * 0.12, armRz: 0.1 + Math.sin(t * 0.9) * 0.25, elbowR: -0.35, armLx: 0.1, lean: 0.18, headX: 0.25 }),
  basket: (p) => Object.assign(p, { armRx: -0.45, elbowR: -1.05, armRz: 0, armLx: -0.55, elbowL: -1.1, armLz: 0.25 }),
  book: (p, t) => Object.assign(p, { armRx: -0.55, elbowR: -1.25, armRz: -0.1, armLx: -0.55, elbowL: -1.25, armLz: 0.35 + Math.max(0, Math.sin(t * 0.7)) * 0.1, headX: 0.35, headY: 0 }),
};

/**
 * Choose a pose and ease into it. how: { speed, stride, state, time, wave, cheer, carry, landed, vy, steer, work, lookYaw }.
 * wave and cheer are seconds left; landed runs from 1 to 0 after touching down; lookYaw turns only the head.
 */
export function posePerson(person, dt, { speed = 0, stride: phase = 0, state = 'ground', time = 0, wave = 0, cheer = 0, carry = false, landed = 0, vy = 0, steer = 0, work = false, lookYaw = null }) {
  const p = { ...REST };
  if (state === 'ground') {
    if (speed > 0.25) stride(p, speed, phase, time);
    else idle(p, time);
    if (work && speed <= 0.25) WORK[person.tool]?.(p, time);
    if (carry) Object.assign(p, { armLx: -0.72, armRx: -0.72, armLz: 0.06, armRz: -0.06, elbowL: -0.95, elbowR: -0.95, lean: p.lean - 0.09, twist: p.twist * 0.4 });
    if (landed > 0) {
      p.bodyY -= landed * 0.22;
      p.kneeL += landed * 1.1;
      p.kneeR += landed * 1.1;
      p.legLx -= landed * 0.62;
      p.legRx -= landed * 0.62;
      p.lean += landed * 0.35;
      p.armLz -= landed * 0.5;
      p.armRz += landed * 0.5;
    }
  } else STATES[state](p, { phase, time, steer, vy });
  if (cheer > 0) {
    const hop = Math.abs(Math.sin(time * 7.5));
    Object.assign(p, { armLx: -2.75, armRx: -2.75, armLz: -0.4 - hop * 0.2, armRz: 0.4 + hop * 0.2, elbowL: -0.35, elbowR: -0.35, lean: -0.05, headX: -0.2 });
    if (state === 'ground') Object.assign(p, { bodyY: 0.86 + hop * 0.16, kneeL: (1 - hop) * 0.5, kneeR: (1 - hop) * 0.5, legLx: (hop - 1) * 0.28, legRx: (hop - 1) * 0.28 });
  } else if (wave > 0) {
    Object.assign(p, { armRx: -2.75, armRz: 0.4 + Math.sin(time * 9) * 0.35, elbowR: -0.45, headZ: 0.1 });
  }
  if (lookYaw !== null) p.headY = clamp(lookYaw, -1.15, 1.15);
  const k = ease(landed > 0.6 ? 30 : state === 'ground' ? 17 : 10, dt);
  const b = person.blend;
  for (const key in p) b[key] = b[key] === undefined ? p[key] : lerp(b[key], p[key], k);
  apply(person, b);
}

function apply(person, b) {
  const { body, torso, head, armL, armR, legL, legR } = person;
  body.position.y = b.bodyY;
  body.rotation.set(b.tilt, 0, b.sway);
  torso.rotation.set(b.lean, b.twist, -b.sway * 1.4);
  head.rotation.set(b.headX - b.lean * 0.7, b.headY - b.twist, b.headZ + b.sway * 0.4, 'YXZ');
  armL.upper.rotation.set(b.armLx, 0, b.armLz);
  armR.upper.rotation.set(b.armRx, 0, b.armRz);
  armL.lower.rotation.x = b.elbowL;
  armR.lower.rotation.x = b.elbowR;
  legL.upper.rotation.set(b.legLx, 0, b.legLz - b.sway);
  legR.upper.rotation.set(b.legRx, 0, b.legRz - b.sway);
  legL.lower.rotation.x = b.kneeL;
  legR.lower.rotation.x = b.kneeR;
  legL.foot.rotation.x = clamp(-(b.legLx + b.kneeL) * 0.62, -0.7, 0.6);
  legR.foot.rotation.x = clamp(-(b.legRx + b.kneeR) * 0.62, -0.7, 0.6);
  if (person.scarfTail) person.scarfTail.rotation.x = b.scarf;
}
