// The tailor: builds the courier and every islander from one body, with their own face, hair, hat, clothes and tools.
import * as THREE from '../../vendor/three.module.min.js';
import { joinParts, joint } from './personRig.js';

/** A smooth turned shape from [radius, height] pairs. */
const turned = (profile, sides = 14) => new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), sides);
const DARK = '#23232c';

const HATS = {
  courier: (b, c) => {
    b.add(turned([[0.205, 0], [0.225, 0.05], [0.235, 0.1], [0.19, 0.15], [0.02, 0.165]], 16), c, { y: 0.255, z: -0.02, rx: -0.08, dark: 0.12 });
    b.tube(0.212, 0.212, 0.05, '#1f3f62', { y: 0.235, z: -0.02, rx: -0.08, sides: 16 });
    b.ball(0.17, '#1f3f62', { y: 0.238, z: 0.15, sy: 0.1, sz: 0.8, rx: 0.2 });
    b.ball(0.04, '#ffd45e', { y: 0.315, z: 0.2, sz: 0.4, detail: 8 });
  },
  straw: (b, c) => {
    b.cone(0.44, 0.24, c, { y: 0.24, sides: 16, dark: 0.3 });
    b.tube(0.2, 0.2, 0.03, '#a8432f', { y: 0.29, sides: 14 });
  },
  sun: (b, c) => {
    b.tube(0.37, 0.36, 0.025, c, { y: 0.27, sides: 18 });
    b.ball(0.2, c, { y: 0.29, sy: 0.72 });
    b.tube(0.206, 0.2, 0.05, '#d9483b', { y: 0.295, sides: 16 });
  },
  scarf: (b, c) => {
    b.ball(0.222, c, { y: 0.2, z: -0.035, sy: 0.98, dark: 0.15 });
    b.ball(0.06, c, { y: 0.1, z: -0.23, sy: 1.4 });
  },
  /** A home-made gull: white hood, orange beak, and eyes that do not agree with each other. */
  gull: (b, c) => {
    b.ball(0.262, c, { y: 0.24, z: -0.03, sy: 1.02, detail: 14, dark: 0.08 });
    b.cone(0.125, 0.4, '#ff9d2e', { y: 0.32, z: 0.17, rx: 1.75, sy: 1, sides: 8, dark: 0 });
    b.ball(0.035, '#d8432f', { y: 0.27, z: 0.47, detail: 6 });
    for (const s of [-1, 1]) {
      b.ball(0.088, '#ffffff', { x: s * 0.125, y: 0.45, z: 0.12, detail: 10, dark: 0 });
      b.ball(0.042, DARK, { x: s * 0.13 + 0.015, y: 0.46 + s * 0.022, z: 0.192, detail: 8, dark: 0 });
    }
    for (const x of [-0.05, 0, 0.05]) b.beam([x, 0.48, -0.06], [x * 2.4, 0.66, -0.14], 0.018, c, { sides: 4 });
  },
  band: (b, c) => b.tube(0.212, 0.212, 0.05, c, { y: 0.235, z: -0.012, sides: 16 }),
  cap: (b, c) => {
    b.ball(0.218, c, { y: 0.245, z: -0.015, sy: 0.72, dark: 0.1 });
    b.ball(0.14, c, { y: 0.255, z: 0.19, sy: 0.14, sz: 1.05, rx: 0.12 });
  },
  hard: (b, c) => {
    b.ball(0.225, c, { y: 0.25, z: -0.01, sy: 0.8 });
    b.tube(0.25, 0.25, 0.02, c, { y: 0.25, sides: 16 });
    b.box(0.05, 0.05, 0.4, '#fff6e4', { y: 0.4, z: -0.01 });
  },
  wool: (b, c) => {
    b.ball(0.222, c, { y: 0.23, z: -0.02, sy: 0.95 });
    b.tube(0.226, 0.226, 0.06, '#fff1d2', { y: 0.21, z: -0.015, sides: 16 });
    b.ball(0.055, '#fff1d2', { y: 0.46, z: -0.02, detail: 7 });
  },
};

const HAIR = {
  short: () => {},
  bun: (b, c) => b.ball(0.095, c, { y: 0.24, z: -0.245 }),
  tail: (b, c) => {
    b.ball(0.06, c, { y: 0.24, z: -0.22, detail: 8 });
    b.ball(0.075, c, { y: 0.1, z: -0.27, sy: 2, detail: 9 });
  },
  long: (b, c) => {
    b.ball(0.19, c, { y: 0.07, z: -0.09, sy: 1.25, sz: 0.75 });
  },
  curly: (b, c) => {
    for (let i = 0; i < 9; i++) b.ball(0.085, c, { x: Math.sin(i * 0.7 - 2.8) * 0.18, y: 0.2 + (i % 3) * 0.08, z: -0.06 - Math.abs(Math.cos(i * 0.7 - 2.8)) * 0.12, detail: 7 });
  },
};

function drawHead(b, look) {
  const { skin, hair } = look;
  b.tube(0.066, 0.072, 0.14, skin, { y: -0.06, sides: 10 });
  b.ball(0.192, skin, { y: 0.17, sy: 1.02, sz: 0.98, detail: 16, dark: 0.1 });
  b.ball(0.13, skin, { y: 0.075, z: 0.045, sy: 0.72, detail: 12, dark: 0 });
  if (look.style !== 'bald') {
    b.ball(0.204, hair, { y: 0.2, z: -0.034, detail: 14, dark: 0.15 });
    // A side parting across the forehead.
    b.ball(0.12, hair, { x: -0.07, y: 0.308, z: 0.095, sy: 0.42, sz: 0.62, rz: 0.3, detail: 9 });
    b.ball(0.1, hair, { x: 0.09, y: 0.305, z: 0.09, sy: 0.4, sz: 0.62, rz: -0.35, detail: 9 });
    for (const s of [-1, 1]) b.ball(0.045, hair, { x: s * 0.184, y: 0.2, z: 0.04, sy: 1.7, sx: 0.45, detail: 7 });
  }
  (HAIR[look.style] ?? HAIR.short)(b, hair);
  for (const s of [-1, 1]) {
    b.ball(0.045, skin, { x: s * 0.194, y: 0.155, z: 0, sx: 0.5, detail: 8 });
    b.ball(0.043, '#fffaf0', { x: s * 0.071, y: 0.182, z: 0.162, sy: 1.18, sz: 0.5, detail: 10, dark: 0 });
    b.ball(0.027, DARK, { x: s * 0.069, y: 0.18, z: 0.18, sy: 1.25, sz: 0.45, detail: 9, dark: 0 });
    b.ball(0.009, '#ffffff', { x: s * 0.069 + 0.011, y: 0.194, z: 0.193, detail: 5, dark: 0 });
    b.box(0.075, 0.016, 0.02, look.style === 'bald' ? '#6b625c' : hair, { x: s * 0.074, y: 0.245, z: 0.176, rz: s * -0.12, dark: 0 });
    b.ball(0.034, '#e5806c', { x: s * 0.112, y: 0.11, z: 0.142, sz: 0.3, sy: 0.62, detail: 8, dark: 0 });
  }
  b.ball(0.028, skin, { y: 0.135, z: 0.196, sy: 0.9, detail: 8, dark: 0 });
  // A small smile: three short strokes.
  b.beam([-0.045, 0.082, 0.172], [-0.018, 0.069, 0.183], 0.008, '#8e3a37', { sides: 4 });
  b.beam([-0.018, 0.069, 0.183], [0.018, 0.069, 0.183], 0.008, '#8e3a37', { sides: 4 });
  b.beam([0.018, 0.069, 0.183], [0.045, 0.082, 0.172], 0.008, '#8e3a37', { sides: 4 });
  if (look.beard) {
    b.ball(0.135, hair, { y: 0.045, z: 0.07, sy: 0.85, sz: 0.82, detail: 10 });
    b.ball(0.05, hair, { x: -0.035, y: 0.1, z: 0.178, sy: 0.4, sz: 0.5, rz: 0.25, detail: 7 });
    b.ball(0.05, hair, { x: 0.035, y: 0.1, z: 0.178, sy: 0.4, sz: 0.5, rz: -0.25, detail: 7 });
  }
  if (look.glasses) {
    for (const s of [-1, 1]) {
      b.torus(0.052, 0.008, '#3a3036', { x: s * 0.072, y: 0.18, z: 0.196, segments: 12, sides: 4 });
      b.beam([s * 0.124, 0.185, 0.19], [s * 0.19, 0.19, 0.02], 0.007, '#3a3036', { sides: 4 });
    }
    b.beam([-0.022, 0.185, 0.2], [0.022, 0.185, 0.2], 0.007, '#3a3036', { sides: 4 });
  }
  HATS[look.hat]?.(b, look.hatColor);
}

const oval = { sz: 0.74 };

function drawTorso(b, look) {
  const { coat, trim = '#f3e4c0' } = look;
  if (look.outfit === 'dress') b.add(turned([[0.33, -0.44], [0.27, -0.2], [0.185, 0.08], [0.215, 0.3], [0.215, 0.42], [0.13, 0.52], [0.06, 0.55]]), coat, { ...oval, sz: 0.82, dark: 0.28 });
  else b.add(turned([[0.238, -0.09], [0.232, -0.03], [0.2, 0.08], [0.226, 0.28], [0.226, 0.4], [0.15, 0.5], [0.066, 0.55]]), coat, { ...oval, dark: 0.26 });
  b.ball(0.215, coat, { y: 0.43, sx: 1.12, sy: 0.42, sz: 0.62, dark: 0 });
  if (look.outfit === 'apron') {
    b.box(0.3, 0.62, 0.02, trim, { y: -0.3, z: 0.19, rx: -0.04 });
    b.box(0.17, 0.09, 0.02, look.coat, { y: -0.05, z: 0.21 });
    b.tube(0.212, 0.212, 0.03, trim, { ...oval, y: 0.06 });
  } else if (look.outfit === 'vest') {
    for (const s of [-1, 1]) b.box(0.13, 0.5, 0.03, trim, { x: s * 0.1, y: -0.1, z: 0.158, rz: s * 0.05 });
    b.box(0.34, 0.5, 0.03, trim, { y: -0.1, z: -0.168 });
  } else if (look.outfit === 'jacket') {
    b.tube(0.236, 0.241, 0.03, coat, { ...oval, y: -0.1, sides: 16, dark: 0.4 });
    b.box(0.026, 0.51, 0.014, trim, { y: -0.07, z: 0.166, rx: 0.02, dark: 0 });
    for (const s of [-1, 1]) {
      b.box(0.115, 0.1, 0.03, coat, { x: s * 0.125, y: -0.03, z: 0.15, rz: s * 0.05, dark: 0.45 });
      b.box(0.125, 0.035, 0.036, trim, { x: s * 0.125, y: 0.06, z: 0.15, rz: s * 0.05 });
      b.box(0.1, 0.085, 0.035, trim, { x: s * 0.065, y: 0.44, z: 0.115, rz: s * -0.62, rx: -0.5 });
    }
    for (const y of [0.1, 0.22, 0.33]) b.ball(0.016, '#7a4526', { x: 0.035, y, z: 0.168, detail: 6 });
  } else {
    b.tube(0.242, 0.242, 0.03, trim, { ...oval, y: -0.09, sides: 14 });
    for (const y of [0.12, 0.26]) b.ball(0.014, '#f7efd8', { y, z: 0.163, detail: 5 });
  }
  if (look.belt) b.tube(0.215, 0.215, 0.04, look.belt, { ...oval, y: 0.02 });
  if (look.scarf) {
    b.torus(0.112, 0.052, look.scarf, { y: 0.535, rx: Math.PI / 2, sides: 8 });
    b.ball(0.05, look.scarf, { x: 0.06, y: 0.5, z: 0.13, detail: 7 });
  }
  if (look.bag) drawSatchel(b, look.bag);
}

/** The mail satchel: strap over one shoulder, big flap, buckles, and a letter that never quite fits. */
function drawSatchel(b, leather) {
  const strap = '#6d3d22';
  // It lies on the coat all the way: over the shoulder, across front and back, down to the bag.
  const line = [[-0.13, 0.53, 0.03], [-0.11, 0.45, 0.125], [-0.05, 0.35, 0.168], [0.02, 0.24, 0.17], [0.1, 0.12, 0.146], [0.18, 0.01, 0.12], [0.25, -0.05, 0.07]];
  for (const side of [1, -1]) {
    for (let i = 0; i < line.length - 1; i++) {
      const [[ax, ay, az], [bx, by, bz]] = [line[i], line[i + 1]];
      b.beam([ax, ay, az * side], [bx, by, bz * side], 0.021, strap, { sides: 6 });
    }
  }
  b.box(0.13, 0.25, 0.35, leather, { x: 0.305, y: -0.25, rz: 0.06, dark: 0.3 });
  b.box(0.15, 0.15, 0.365, '#a8602f', { x: 0.31, y: -0.12, rz: 0.06 });
  b.box(0.1, 0.12, 0.2, '#fff6e4', { x: 0.29, y: -0.02, z: 0.03, rx: 0.12 });
  for (const z of [-0.1, 0.1]) {
    b.box(0.016, 0.13, 0.03, strap, { x: 0.392, y: -0.18, z });
    b.box(0.02, 0.035, 0.045, '#ffd45e', { x: 0.394, y: -0.17, z });
  }
}

/** What an islander works with, held in the right hand. */
const TOOLS = {
  broom: (b) => {
    b.beam([0, 0.55, 0.05], [0, -0.75, 0.05], 0.018, '#b98a58');
    b.cone(0.13, 0.32, '#d9bf74', { y: -1.02, z: 0.05, sides: 8 });
  },
  rake: (b) => {
    b.beam([0, 0.6, 0.05], [0, -0.8, 0.05], 0.018, '#b98a58');
    b.box(0.36, 0.04, 0.04, '#8b6c4b', { y: -0.84, z: 0.05 });
    for (let i = 0; i < 5; i++) b.box(0.02, 0.1, 0.02, '#8b6c4b', { x: i * 0.08 - 0.16, y: -0.93, z: 0.05 });
  },
  hammer: (b) => {
    b.beam([0, -0.29, -0.04], [0, -0.29, 0.26], 0.016, '#b98a58');
    b.box(0.06, 0.15, 0.07, '#4a525c', { y: -0.37, z: 0.26 });
  },
  rod: (b) => {
    b.beam([0, -0.29, -0.15], [0, 0.35, 1.7], 0.014, '#8b6c4b', { sides: 4 });
    b.beam([0, 0.35, 1.7], [0, -1.5, 1.8], 0.005, '#ffffff', { sides: 3 });
    b.ball(0.05, '#e4573d', { y: -1.5, z: 1.8, detail: 6 });
  },
  can: (b) => {
    b.tube(0.1, 0.1, 0.2, '#4f9aa6', { y: -0.52, z: 0.06 });
    b.beam([0, -0.45, 0.14], [0, -0.33, 0.34], 0.02, '#4f9aa6');
    b.beam([0, -0.32, -0.02], [0, -0.32, 0.12], 0.014, '#2f6a74');
  },
  basket: (b) => {
    b.tube(0.15, 0.2, 0.17, '#c79257', { y: -0.5, z: 0.12, sides: 10 });
    for (let i = 0; i < 4; i++) b.ball(0.065, ['#f2a33a', '#e4573d', '#7cc04a'][i % 3], { x: Math.cos(i * 1.6) * 0.09, y: -0.32, z: 0.12 + Math.sin(i * 1.6) * 0.09, detail: 6 });
  },
  book: (b) => {
    b.box(0.2, 0.03, 0.26, '#fff6e4', { x: -0.06, y: -0.31, z: 0.12, rx: 0.4 });
    b.box(0.22, 0.012, 0.28, '#2b8f8a', { x: -0.06, y: -0.325, z: 0.12, rx: 0.4 });
  },
};

function drawHand(b, skin, side) {
  b.ball(0.05, skin, { y: -0.275, z: 0.005, sx: 0.72, sy: 1.1, detail: 9 });
  b.ball(0.034, skin, { y: -0.328, z: 0.018, sx: 0.85, sy: 1.25, sz: 1.3, detail: 8 });
  b.ball(0.019, skin, { x: side * -0.02, y: -0.275, z: 0.05, sy: 1.7, detail: 6 });
}

/**
 * look: { skin, coat, trim, legs, boots, hair, style, hat, hatColor, scarf, bag, outfit, beard, glasses, belt, tool, size }
 * outfit: jacket, vest, apron, dress or plain shirt.
 */
export function createPerson(look) {
  const root = new THREE.Group();
  const body = joint(root, 0, 0.88, 0, (b) => {
    if (look.outfit !== 'dress') b.add(turned([[0.05, -0.17], [0.16, -0.13], [0.205, -0.03], [0.2, 0.06]]), look.legs, oval);
  });
  const torso = joint(body, 0, 0, 0, (b) => drawTorso(b, look));
  const head = joint(torso, 0, 0.61, 0, (b) => drawHead(b, look));
  const scarfTail = look.scarf ? joint(torso, -0.05, 0.53, -0.13, (b) => {
    // One narrow end, blown off to the side the bag is not on.
    b.box(0.066, 0.17, 0.02, look.scarf, { x: -0.075, y: -0.17, z: -0.03, rz: -0.44, dark: 0 });
    b.box(0.058, 0.13, 0.018, look.scarf, { x: -0.1, y: -0.29, z: -0.038, rz: -0.2, dark: 0 });
  }) : null;
  const bare = look.outfit === 'dress' || look.outfit === 'apron' || look.sleeves === 'short';
  const arm = (side) => {
    const upper = joint(torso, side * 0.232, 0.44, 0, (b) => {
      b.ball(0.079, look.coat, { detail: 10, dark: 0 });
      b.tube(0.062, 0.076, 0.27, look.coat, { y: -0.27, sides: 10, dark: 0.1 });
    });
    const lower = joint(upper, side * 0.012, -0.265, 0, (b) => {
      b.ball(0.06, bare ? look.skin : look.coat, { detail: 9, dark: 0 });
      b.tube(bare ? 0.042 : 0.054, bare ? 0.054 : 0.061, 0.2, bare ? look.skin : look.coat, { y: -0.2, sides: 10, dark: 0.1 });
      b.tube(bare ? 0.044 : 0.061, bare ? 0.044 : 0.058, 0.045, bare ? look.skin : (look.trim ?? look.coat), { y: -0.235, sides: 10 });
      drawHand(b, look.skin, side);
      if (side > 0 && look.tool) TOOLS[look.tool](b);
    });
    return { upper, lower };
  };
  const shorts = look.shorts;
  const leg = (side) => {
    const upper = joint(body, side * 0.098, -0.05, 0, (b) => {
      b.tube(shorts ? 0.098 : 0.076, 0.103, 0.39, look.legs, { y: -0.36, sides: 11, dark: 0.1 });
      if (shorts) b.tube(0.1, 0.1, 0.035, look.trim ?? look.legs, { y: -0.36, sides: 11 });
    });
    const lower = joint(upper, 0, -0.39, 0, (b) => {
      b.ball(0.07, shorts ? look.skin : look.legs, { detail: 9, dark: 0 });
      b.tube(shorts ? 0.05 : 0.066, shorts ? 0.066 : 0.074, 0.22, shorts ? look.skin : look.legs, { y: -0.22, sides: 10, dark: 0 });
      if (shorts) b.tube(0.07, 0.07, 0.06, '#fff1d2', { y: -0.22, sides: 11 });
      b.tube(0.066, 0.079, 0.17, look.boots, { y: -0.37, sides: 11 });
    });
    const foot = joint(lower, 0, -0.37, 0, (b) => {
      b.ball(0.083, look.boots, { y: -0.015, z: 0.012, sy: 0.72, detail: 10 });
      b.ball(0.082, look.boots, { y: -0.026, z: 0.115, sy: 0.6, sz: 1.2, detail: 10 });
      b.box(0.135, 0.026, 0.29, '#2c2320', { y: -0.075, z: 0.062, dark: 0 });
    });
    return { upper, lower, foot };
  };
  const person = { root, body, torso, head, scarfTail, armL: arm(-1), armR: arm(1), legL: leg(-1), legR: leg(1), blend: {}, tool: look.tool };
  root.scale.setScalar(look.size ?? 1);
  person.skin = joinParts(root);
  return person;
}

export const COURIER_LOOK = {
  skin: '#c98a5e', coat: '#f4b52e', trim: '#fff0c9', legs: '#2b5a7c', shorts: true, boots: '#7a4428', hair: '#33201b', style: 'tail', outfit: 'jacket',
  hat: 'courier', hatColor: '#2f6fa3', scarf: '#e8503a', bag: '#8f4f2b',
};
