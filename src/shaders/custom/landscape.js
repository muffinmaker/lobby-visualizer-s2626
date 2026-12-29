import { PALETTE_FN, PALETTE_UNIFORMS } from '../../paletteGlsl.js';
import { pct } from '../../uniformSpecs.js';
import { OWN_SKY_GLSL, OWN_SKY_UNIFORMS } from '../ownSky.js';
import { LIFE_GLSL } from '../../lifeCycle.js';

// Quiet ridges in flat, dark tones, made to lie on top of another visual as a mixer layer.
export default {
  id: 'landscape',
  label: 'Landscape',
  ownAlpha: true,
  fed: ['uLandscapeRun'],
  frame(u, step) {
    u.uLandscapeRun.value += step * u.uRidgeTravel.value;
  },
  uniforms: {
    ...OWN_SKY_UNIFORMS,
    uLandscapeTrees: {
      ...pct(0, 0, 1), label: 'Pine trees',
      help: 'A thin row of dark pine trees on the nearest ridge. Higher = taller. 0 = none.',
    },
    uLandscapeCabins: {
      ...pct(0, 0, 1), label: 'Cabin lights',
      help: 'A few small warm windows on the nearest ridge. 0 = nobody is home.',
    },
  },
  vertex: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = vec4(position, 1.0);
    }
  `,
  fragment: /* glsl */ `
    uniform float uTime;
    uniform float uZoom;
    uniform float uPanX;
    uniform float uPanY;
    uniform float uBrightness;
    uniform float uSaturation;
    uniform float uPalette;
    uniform float uAspect;
    uniform float uRidges;
    uniform float uRidgeHeight;
    uniform float uRidgeRough;
    uniform float uRidgeLevel;
    uniform float uRidgeMist;
    uniform float uRidgeTint;
    uniform float uRidgeSky;
    uniform float uLandscapeRun;
    uniform float uLandscapeTrees;
    uniform float uLandscapeCabins;
    ${PALETTE_UNIFORMS}
    ${PALETTE_FN}
    ${LIFE_GLSL}

    varying vec2 vUv;

    float hash1(float n) { return fract(sin(n * 127.1) * 43758.5453); }
    ${OWN_SKY_GLSL}
    float noise1(float x) {
      float i = floor(x), f = fract(x);
      return mix(hash1(i), hash1(i + 1.0), f * f * (3.0 - 2.0 * f));
    }

    float ridge(float x, float seed) {
      float h = noise1(x * 1.1 + seed) * 0.75 + noise1(x * 2.7 + seed * 2.0) * 0.25;
      return h + uRidgeRough * (0.22 * noise1(x * 7.0 + seed * 3.0) + 0.07 * noise1(x * 19.0 + seed) - 0.14);
    }

    void main() {
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0) / clamp(uZoom, 0.3, 6.0) - vec2(uPanX, uPanY) * 0.05;
      float px = 0.75 * fwidth(p.y);
      vec3 air = namedPalette(0.1 + 0.1 * uColorPhase, uPalette);
      air = mix(vec3(dot(air, vec3(0.299, 0.587, 0.114))) * vec3(0.8, 0.95, 1.2), air, uRidgeTint);

      // Life cycle: a rosy morning while it is young, a warm evening when it is old.
      air *= mix(vec3(1.0), vec3(1.25, 0.82, 0.62), max(uLifeTired, uLifeOn * (1.0 - uLifeGrow) * 0.6));

      // A breath of light where the land meets the sky.
      float over = max(p.y - uRidgeLevel, 0.0);
      vec3 col = air * exp(-over * 5.0) * 0.4 * uRidgeSky;
      float a = 0.0;
      float n = max(uRidges, 1.0);
      for (int i = 0; i < 5; i++) {
        float fi = float(i);
        float here = clamp(n - fi, 0.0, 1.0);
        if (here <= 0.0) break;
        // 0 = farthest and palest, 1 = nearest and darkest
        float near = (fi + 1.0) / ceil(n);
        float x = p.x * (0.8 + 0.35 * fi) + uLandscapeRun * (0.25 + near) + fi * 5.3 + uLifeKind * 3.7;
        float top = uRidgeLevel - 0.055 * fi + uRidgeHeight * (1.0 - 0.55 * near) * ridge(x, 4.0 + fi * 7.0);
        float ground = top;
        if (i == int(ceil(n)) - 1) {
          if (uLandscapeTrees > 0.001) {
            float grid = 0.03;
            float gx = (p.x * (0.8 + 0.35 * fi) + uLandscapeRun * (0.25 + near)) / grid;
            float id = floor(gx) + uLifeKind * 7.0;
            float tall = (0.02 + 0.045 * hash1(id)) * uLandscapeTrees * step(0.25, hash1(id + 5.0));
            tall *= lifePart(hash1(id + 9.0), hash1(id + 13.0));
            top += tall * max(1.0 - abs(fract(gx) - 0.5) * 2.6, 0.0);
          }
        }
        float cover = smoothstep(px, -px, p.y - top) * here;
        float below = top - p.y;
        vec3 ink = air * mix(0.15, 0.016, near) + vec3(0.004, 0.006, 0.011);
        if (uOwnSky > 0.001) ink += skyLow() * uOwnSky * (0.42 * (1.0 - near) + 0.5 * uRidgeMist * smoothstep(0.0, 0.25, below) * (1.0 - near));
        ink += air * uRidgeMist * 0.13 * smoothstep(0.0, 0.22, below) * (1.0 - 0.75 * near);
        if (uLandscapeCabins > 0.001 && i == int(ceil(n)) - 1) {
          float grid = 0.27;
          float gx = (p.x * (0.8 + 0.35 * fi) + uLandscapeRun * (0.25 + near)) / grid;
          float id = floor(gx) + uLifeKind * 5.0;
          vec2 d = vec2((fract(gx) - 0.3 - 0.4 * hash1(id + 2.0)) * grid, ground - p.y - 0.03 - 0.03 * hash1(id + 7.0));
          float home = lifePart(0.5 + 0.5 * hash1(id + 3.0), 0.7 * hash1(id + 6.0)) * step(hash1(id + 11.0), 0.2 + 0.8 * uLandscapeCabins);
          float window = smoothstep(0.0055, 0.0035, max(abs(d.x), abs(d.y)));
          ink += home * vec3(1.0, 0.62, 0.22) * (window * 0.9 + exp(-length(d) * 75.0) * 0.35 * uLandscapeCabins);
        }
        col = mix(col, ink, cover);
        a = mix(a, 1.0, cover);
      }
      if (uOwnSky > 0.001) {
        // The land takes some light from its sky, the far hills most.
        col = mix(col, col + ownSky(p, uRidgeLevel, uTime * 4.0) * (1.0 - a) + skyLow() * a * 0.05, uOwnSky);
        a = max(a, uOwnSky);
      }
      float gray = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(vec3(gray), col, uSaturation) * uBrightness;
      gl_FragColor = vec4(col, a);
    }
  `,
};
