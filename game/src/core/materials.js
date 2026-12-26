// Shared materials. Every solid thing uses the same painted look: vertex colour, night glow and a little wind.
import * as THREE from '../../vendor/three.module.min.js';
import { layeredNoise } from './random.js';

/** Values the day, weather and wind systems write once a frame for every shader to read. */
export const worldUniforms = {
  uTime: { value: 0 },
  uNight: { value: 0 },
  /** A moment when every lamp and window flares, day or night. */
  uJoy: { value: 0 },
  uWind: { value: 0.4 },
  uWet: { value: 0 },
  uSkyTop: { value: new THREE.Color('#3f8fd6') },
  uHorizon: { value: new THREE.Color('#bfe3ee') },
  uSunColor: { value: new THREE.Color('#fff2d0') },
  uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3) },
  uStorm: { value: 0 },
  uNoise: { value: null },
  /** Metres from the eye to whoever it follows; leaves in between are thinned out. 0 for a shot of its own. */
  uSubject: { value: 0 },
};

function tilingNoiseTexture(size = 256) {
  const data = new Uint8Array(size * size * 4);
  const cells = 8;
  const seamless = (x, y, seed, scale) => {
    const f = (u, v) => layeredNoise(u * scale, v * scale, 4, seed);
    const fade = (t) => t * t * (3 - 2 * t);
    const tx = fade(x / cells);
    const ty = fade(y / cells);
    return (f(x, y) * (1 - tx) + f(x - cells, y) * tx) * (1 - ty) + (f(x, y - cells) * (1 - tx) + f(x - cells, y - cells) * tx) * ty;
  };
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const x = (i / size) * cells;
      const y = (j / size) * cells;
      const k = (j * size + i) * 4;
      data[k] = 128 + seamless(x, y, 3, 1) * 150;
      data[k + 1] = 128 + seamless(x, y, 33, 1.7) * 150;
      data[k + 2] = 128 + seamless(x, y, 63, 3.1) * 150;
      data[k + 3] = 255;
    }
  }
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.needsUpdate = true;
  return t;
}

function paintedMaterial({ sway = false, doubleSide = false, shine = 0 } = {}) {
  const Base = shine ? THREE.MeshPhongMaterial : THREE.MeshLambertMaterial;
  const material = new Base({ vertexColors: true, side: doubleSide ? THREE.DoubleSide : THREE.FrontSide });
  if (shine) {
    material.shininess = shine;
    material.specular = new THREE.Color('#5a6066');
  }
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, worldUniforms);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 extra;\nvarying float vGlow;\nuniform float uTime;\nuniform float uWind;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vGlow = extra.x;
        ${sway ? `#ifdef USE_INSTANCING
          vec2 root = instanceMatrix[3].xz;
          float gust = sin(uTime * 1.3 + root.x * 0.05 + root.y * 0.07) + 0.5 * sin(uTime * 3.1 + root.x * 0.4 + position.y);
          transformed.xz += vec2(gust, gust * 0.6) * extra.y * uWind;
        #endif` : ''}`);
    if (sway) {
      // Leaves between the eye and the van or the courier are thinned to a mesh one can see through.
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSeen;').replace('#include <project_vertex>', '#include <project_vertex>\nvSeen = mvPosition.xyz;');
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vSeen;\nuniform float uSubject;')
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
          float inFront = smoothstep(uSubject + 0.5, uSubject - 2.0, -vSeen.z) * smoothstep(3.4, 2.2, length(vSeen.xy - vec2(0.0, 0.5)));
          float grain = fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
          if (inFront * 1.02 > grain) discard;`);
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;\nuniform float uNight;\nuniform float uJoy;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vColor.rgb * (vGlow < 0.0 ? -vGlow : vGlow * (uNight + uJoy));');
  };
  material.customProgramCacheKey = () => `painted${sway}${doubleSide}${shine > 0}`;
  return material;
}

export const materials = {};

export function createMaterials() {
  worldUniforms.uNoise.value = tilingNoiseTexture();
  materials.solid = paintedMaterial();
  materials.glossy = paintedMaterial({ shine: 60 });
  materials.foliage = paintedMaterial({ sway: true });
  materials.fronds = paintedMaterial({ sway: true, doubleSide: true });
  return materials;
}

/** Soft round glow used for lamps, headlights and the moon path. */
export function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.25, 'rgba(255,255,255,.45)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}
